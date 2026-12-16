import { Request, Response } from 'express';
import Experience from '../models/Experience.js';
import { textMatch } from '../utils/textMatch.js';

// @desc    Get analytics data
// @route   GET /api/analytics
// @access  Public
export const getAnalytics = async (req: Request, res: Response): Promise<void> => {
    try {
        const totalExperiences = await Experience.countDocuments();

        const successCount = await Experience.countDocuments({ outcome: { $in: ['success', 'improvement'] } });
        const failureCount = await Experience.countDocuments({ outcome: { $in: ['complication', 'no improvement'] } });

        const topConditions = await Experience.aggregate([
            { $group: { _id: '$condition', count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 5 }
        ]);

        const topHospitals = await Experience.aggregate([
            { $group: { _id: '$hospital', count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 5 }
        ]);

        const hospitalStats = await Experience.aggregate([
            {
                $group: {
                    _id: '$hospital',
                    total: { $sum: 1 },
                    successRate: {
                        $avg: {
                            $cond: [{ $in: ['$outcome', ['success', 'improvement']] }, 1, 0]
                        }
                    }
                }
            },
            { $sort: { successRate: -1, total: -1 } },
            { $limit: 10 }
        ]);

        const experiencesOverTime = await Experience.aggregate([
            {
                $group: {
                    _id: {
                        month: { $month: '$createdAt' },
                        year: { $year: '$createdAt' }
                    },
                    count: { $sum: 1 }
                }
            },
            { $sort: { '_id.year': -1, '_id.month': -1 } },
            { $limit: 6 },
            { $sort: { '_id.year': 1, '_id.month': 1 } }
        ]);

        res.status(200).json({
            stats: {
                totalExperiences,
                hospitals: (await Experience.distinct('hospital')).length,
                successRate: totalExperiences > 0 ? Math.round((successCount / totalExperiences) * 100) : 0
            },
            charts: {
                outcomeDistribution: [
                    { name: 'Success', value: successCount },
                    { name: 'Failure', value: failureCount }
                ],
                topConditions: topConditions.map(c => ({ name: c._id, value: c.count })),
                topHospitals: topHospitals.map(h => ({ name: h._id, value: h.count })),
                growth: experiencesOverTime.map(e => ({ name: `${e._id.month}/${e._id.year}`, value: e.count }))
            },
            hospitalStats
        });
    } catch (error: any) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get trending conditions (last 7 days)
// @route   GET /api/analytics/trending-conditions
// @access  Public
export const getTrendingConditions = async (_req: Request, res: Response): Promise<void> => {
    try {
        const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
        const trending = await Experience.aggregate([
            { $match: { createdAt: { $gte: sevenDaysAgo } } },
            { $group: { _id: '$condition', count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 8 }
        ]);

        res.status(200).json(trending.map(t => ({ condition: t._id, count: t.count })));
    } catch (error: any) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get treatment success rates for a condition
// @route   GET /api/analytics/treatment-success?condition=migraine
// @access  Public
/** Wilson score lower bound (95%): the success rate we can be fairly sure of, given how many cases there are. */
const successLowerBound = (rate: number, n: number): number => {
    const z = 1.96;
    return (rate + z * z / (2 * n) - z * Math.sqrt(rate * (1 - rate) / n + z * z / (4 * n * n))) / (1 + z * z / n);
};

export const getTreatmentSuccess = async (req: Request, res: Response): Promise<void> => {
    try {
        const condition = req.query.condition as string || 'Migraine';

        const results = await Experience.aggregate([
            { $match: { condition: textMatch(condition) } },
            {
                $group: {
                    _id: '$treatment',
                    total: { $sum: 1 },
                    successes: {
                        $sum: {
                            $cond: [{ $in: ['$outcome', ['success', 'improvement']] }, 1, 0]
                        }
                    }
                }
            },
            {
                $project: {
                    treatment: '$_id',
                    successRate: {
                        $cond: [
                            { $gt: ['$total', 0] },
                            { $multiply: [{ $divide: ['$successes', '$total'] }, 100] },
                            0
                        ]
                    },
                    sampleSize: '$total'
                }
            }
        ]);

        // Rank by the success rate the data supports, so "100% of 1" can't beat "86% of 7"
        results.sort((a, b) => successLowerBound(b.successRate / 100, b.sampleSize) - successLowerBound(a.successRate / 100, a.sampleSize));
        res.status(200).json(results.slice(0, 5));
    } catch (error: any) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get hospital trust scores
// @route   GET /api/analytics/hospital-trust?limit=5
// @access  Public
export const getHospitalTrustScores = async (req: Request, res: Response): Promise<void> => {
    try {
        const limit = parseInt(req.query.limit as string) || 5;

        const hospitals = await Experience.aggregate([
            {
                $group: {
                    _id: '$hospital',
                    totalCases: { $sum: 1 },
                    successCases: {
                        $sum: {
                            $cond: [{ $in: ['$outcome', ['success', 'improvement']] }, 1, 0]
                        }
                    },
                    recentCases: {
                        $sum: {
                            $cond: [{ $gte: ['$createdAt', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)] }, 1, 0]
                        }
                    }
                }
            },
            {
                $project: {
                    name: '$_id',
                    totalCases: 1,
                    successCases: 1,
                    // Weighted trust score: base success rate + recency bonus
                    trustScore: {
                        $multiply: [
                            {
                                $add: [
                                    { $divide: ['$successCases', { $add: ['$totalCases', 1] }] },
                                    { $multiply: [{ $divide: ['$recentCases', { $add: ['$totalCases', 1] }] }, 0.1] }
                                ]
                            },
                            100
                        ]
                    }
                }
            },
            { $sort: { trustScore: -1 } },
            { $limit: limit }
        ]);

        res.status(200).json(hospitals);
    } catch (error: any) {
        res.status(500).json({ message: error.message });
    }
};
