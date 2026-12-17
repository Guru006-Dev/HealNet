import { Request, Response } from 'express';
import Hospital from '../models/Hospital.js';
import Experience from '../models/Experience.js';
import cache from '../utils/cache.js';
import { escapeRegex, textMatch } from '../utils/textMatch.js';
import { successLowerBound } from '../utils/ranking.js';

// Case-insensitive comparison, so "migraine" and "Migraine" are one condition
const ANY_CASE = { locale: 'en', strength: 2 };

// @desc    Conditions people have shared experiences for, most shared first
// @route   GET /api/hospitals/conditions
// @access  Private
export const getConditions = async (_req: Request, res: Response): Promise<void> => {
    try {
        const cached = cache.get('hospital_conditions');
        if (cached) {
            res.status(200).json(cached);
            return;
        }
        const conditions = await Experience.aggregate([
            { $group: { _id: { key: { $toLower: '$condition' }, spelling: '$condition' }, cases: { $sum: 1 } } },
            { $sort: { cases: -1 } },
            // one entry per condition, shown in its most common spelling
            { $group: { _id: '$_id.key', condition: { $first: '$_id.spelling' }, cases: { $sum: '$cases' } } },
            { $sort: { cases: -1, condition: 1 } },
            { $limit: 30 },
            { $project: { _id: 0, condition: 1, cases: 1 } }
        ]);
        cache.set('hospital_conditions', conditions, 300);
        res.status(200).json(conditions);
    } catch (error: any) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Search hospitals by name or city
// @route   GET /api/hospitals
// @access  Private
export const searchHospitals = async (req: Request, res: Response): Promise<void> => {
    try {
        const { query } = req.query;

        if (!query) {
            res.status(400).json({ message: 'Query parameter is required' });
            return;
        }

        const cacheKey = `hospital_search_${(query as string).toLowerCase().trim()}`;
        const cachedData = cache.get(cacheKey);
        if (cachedData) {
            res.status(200).json(cachedData);
            return;
        }

        const hospitals = await Hospital.find({
            $or: [
                { name: textMatch(query) },
                { city: textMatch(query) }
            ]
        } as any).limit(10); // Limit results for autocomplete

        cache.set(cacheKey, hospitals, 3600); // Cache for 1 hour

        res.status(200).json(hospitals);
    } catch (error: any) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get all hospitals (for dropdown)
// @route   GET /api/hospitals/all
// @access  Private
export const getAllHospitals = async (req: Request, res: Response): Promise<void> => {
    try {
        // With ?condition=, only that condition's experiences count, and hospitals without any are left out
        const condition = typeof req.query.condition === 'string' ? req.query.condition.trim() : '';
        const cacheKey = condition ? `all_hospitals_${condition.toLowerCase()}` : 'all_hospitals';
        const cachedData = cache.get(cacheKey);
        if (cachedData) {
            res.status(200).json(cachedData);
            return;
        }

        const [list, stats] = await Promise.all([
            Hospital.find().sort({ name: 1 }).lean(),
            Experience.aggregate([
                ...(condition ? [{ $match: { condition } }] : []),
                { $group: {
                    _id: '$hospital',
                    cases: { $sum: 1 },
                    positive: { $sum: { $cond: [{ $in: ['$outcome', ['success', 'improvement']] }, 1, 0] } }
                } }
            ]).collation(ANY_CASE)
        ]);
        const byName = new Map(stats.map(s => [s._id, s]));
        // score: share of shared experiences with a positive outcome, or null when there are none
        const supported = (name: string) => {
            const s = byName.get(name);
            return s ? successLowerBound(s.positive / s.cases, s.cases) : 0;
        };
        const shown = condition
            ? list.filter(h => byName.has(h.name)).sort((a, b) => supported(b.name) - supported(a.name))
            : list;
        const hospitals = shown.map(h => {
            const s = byName.get(h.name);
            return { ...h, cases: s?.cases ?? 0, score: s ? Math.round((s.positive / s.cases) * 100) : null };
        });
        cache.set(cacheKey, hospitals, 300); // short: the counts change as experiences are shared

        res.status(200).json(hospitals);
    } catch (error: any) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Add a new hospital (optional, for seeding or user contribution)
// @route   POST /api/hospitals
// @access  Private
export const addHospital = async (req: Request, res: Response): Promise<void> => {
    try {
        const { name, city, state, address, website } = req.body;

        const hospitalExists = await Hospital.findOne({ name });

        if (hospitalExists) {
            res.status(400).json({ message: 'Hospital already exists' });
            return;
        }

        const hospital = await Hospital.create({
            name,
            city,
            state,
            address,
            website
        });

        res.status(201).json(hospital);
    } catch (error: any) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get hospital by ID with metadata
// @route   GET /api/hospitals/:id
// @access  Public
export const getHospitalById = async (req: Request, res: Response): Promise<void> => {
    try {
        const hospital = await Hospital.findById(req.params.id);
        if (!hospital) {
            res.status(404).json({ message: 'Hospital not found' });
            return;
        }
        res.status(200).json(hospital);
    } catch (error: any) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Update hospital metadata
// @route   PUT /api/hospitals/:id
// @access  Private/Admin
export const updateHospital = async (req: Request, res: Response): Promise<void> => {
    try {
        const hospital = await Hospital.findByIdAndUpdate(req.params.id, req.body, { new: true });
        if (!hospital) {
            res.status(404).json({ message: 'Hospital not found' });
            return;
        }
        // clear cache
        cache.del('all_hospitals');
        res.status(200).json(hospital);
    } catch (error: any) {
        res.status(500).json({ message: error.message });
    }
};
// @desc    Get detailed insights for a specific hospital (Business Case for Hospitals)
// @route   GET /api/hospitals/:id/insights
// @access  Public
export const getHospitalInsights = async (req: Request, res: Response): Promise<void> => {
    try {
        let hospital;
        const id = String(req.params.id);

        // Try to find by ID first (if valid ObjectId)
        if (id.match(/^[0-9a-fA-F]{24}$/)) {
            hospital = await Hospital.findById(id);
        }

        // Fallback: If not found or ID is not an ObjectId, try finding by name (matches demo data)
        if (!hospital) {
            // Check if ID 1, 2, 3 etc matches our demo set names
            const mockNames: Record<string, string> = {
                '1': 'Apollo Hospitals',
                '2': 'AIIMS',
                '3': 'Fortis Hospital',
                '4': 'Max Super Speciality',
                '5': 'Narayana Health',
                '6': 'Manipal Hospital'
            };
            const targetName = mockNames[id] || id;
            hospital = await Hospital.findOne({ name: new RegExp(`^${escapeRegex(targetName)}$`, 'i') });
        }

        if (!hospital) {
            res.status(404).json({ message: 'Hospital records not yet synchronized in the analytics engine.' });
            return;
        }

        // Aggregate experiences for this hospital
        const stats = await Experience.aggregate([
            { $match: { hospital: hospital.name } },
            {
                $group: {
                    _id: '$hospital',
                    totalExperiences: { $sum: 1 },
                    avgHelpfulCount: { $avg: '$helpfulCount' },
                    outcomes: {
                        $push: '$outcome'
                    },
                    conditions: {
                        $push: '$condition'
                    }
                }
            }
        ]);

        if (stats.length === 0) {
            res.status(200).json({
                hospital,
                insights: {
                    totalExperiences: 0,
                    successRate: 0,
                    outcomeBreakdown: [],
                    topConditions: [],
                    recentExperiences: []
                }
            });
            return;
        }

        const hospitalData = stats[0];

        // Process outcomes
        const outcomeCounts: Record<string, number> = {};
        let successCount = 0;
        hospitalData.outcomes.forEach((o: string) => {
            outcomeCounts[o] = (outcomeCounts[o] || 0) + 1;
            if (['success', 'improvement'].includes(o)) successCount++;
        });

        // Process conditions
        const conditionCounts: Record<string, number> = {};
        hospitalData.conditions.forEach((c: string) => {
            conditionCounts[c] = (conditionCounts[c] || 0) + 1;
        });

        const topConditions = Object.entries(conditionCounts)
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 5);

        const outcomeBreakdown = Object.entries(outcomeCounts)
            .map(([name, value]) => ({ name, value }));

        // Get latest 5 experiences
        const recentExperiences = await Experience.find({ hospital: hospital.name })
            .sort({ createdAt: -1 })
            .limit(5)
            .populate('userId', 'name');

        res.status(200).json({
            hospital,
            insights: {
                totalExperiences: hospitalData.totalExperiences,
                successRate: Math.round((successCount / hospitalData.totalExperiences) * 100),
                outcomeBreakdown,
                topConditions,
                recentExperiences
            }
        });
    } catch (error: any) {
        res.status(500).json({ message: error.message });
    }
};
