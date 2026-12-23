import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';

// Replaces req.body with the parsed value, so unknown fields are dropped
// before they reach a controller (this blocks mass assignment).
export const validate = (schema: z.ZodType) => (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
        return res.status(400).json({
            message: 'Invalid request',
            errors: result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }))
        });
    }
    req.body = result.data;
    next();
};

const text = (max: number) => z.string().trim().min(1).max(max);
const optText = (max: number) => z.string().trim().max(max).optional();
const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
// Values rendered as links/images: only http(s), so no javascript: or data: URLs. '' clears the field.
const optHttpUrl = (max: number) =>
    z.union([z.literal(''), z.url({ protocol: /^https?$/, error: 'Must be an http(s) URL' }).max(max)]).optional();
const stringList = z.array(z.string().trim().min(1).max(200)).max(50);

const experienceFields = {
    hospital: text(200),
    condition: text(200),
    // No .min(1): the form lets users post without symptom chips, and the model accepts [].
    symptoms: z.array(z.string().trim().min(1).max(200)).max(50),
    treatment: text(2000),
    outcome: z.enum(['success', 'improvement', 'ongoing', 'no improvement', 'complication']),
    recoveryTime: text(100),
    description: optText(10_000),
    city: optText(100),
    costRange: optText(100),
    isAnonymous: z.boolean().optional()
};

const healthLog = z.object({
    recordType: text(100),
    value: text(200),
    unit: optText(50),
    date: z.coerce.date().optional(),
    notes: optText(2000)
});

const hospital = z.object({
    name: text(200),
    city: text(100),
    state: optText(100),
    address: optText(500),
    website: optHttpUrl(500)
});

export const schemas = {
    register: z.object({
        name: text(100),
        email: z.email().max(254).optional(),
        phone: optText(20),
        username: z.string().regex(/^[a-zA-Z0-9_.]{3,30}$/, '3-30 letters, digits, _ or .').optional(),
        password: z.string().min(8).max(128)
    }).refine((b) => b.email || b.phone, { message: 'Email or phone is required', path: ['email'] }),
    login: z.object({
        email: z.string().trim().max(254).optional(),
        phone: optText(20),
        password: z.string().min(1).max(128)
    }),
    mfaLogin: z.object({ tempToken: z.string().min(1).max(2000), token: text(64) }),
    mfaToken: z.object({ token: text(64) }),
    mfaDisable: z.object({ password: z.string().min(1).max(128) }),

    healthProfile: z.object({
        ageGroup: optText(50),
        biologicalSex: optText(50),
        chronicConditions: stringList.optional(),
        allergies: stringList.optional(),
        pastSurgeries: stringList.optional(),
        lifestyleIndicators: stringList.optional(),
        aiPersonalizationEnabled: z.boolean().optional()
    }),
    healthLog,
    healthLogUpdate: healthLog.partial(),

    experience: z.object(experienceFields),
    experienceUpdate: z.object(experienceFields).partial(),
    comment: z.object({ experienceId: objectId, content: text(2000) }),
    experienceRef: z.object({ experienceId: objectId }),
    message: z.object({ receiverId: objectId, content: text(5000) }),

    profile: z.object({
        username: z.string().regex(/^[a-zA-Z0-9_.]{3,30}$/, '3-30 letters, digits, _ or .').optional(),
        bio: optText(500),
        profilePicture: optHttpUrl(2048),
        location: optText(100),
        contactEmail: z.union([z.email().max(254), z.literal('')]).optional(),
        contactPhone: optText(20),
        allowMessages: z.boolean().optional()
    }),

    report: z.object({ experienceId: objectId, reason: text(200), details: optText(2000) }),
    reportStatus: z.object({ status: z.enum(['pending', 'resolved', 'dismissed']) }),
    adminAction: z.object({
        targetId: objectId,
        actionType: z.enum(['remove', 'ban', 'approve']),
        itemType: z.enum(['experience', 'user']),
        reason: optText(500)
    }),
    hospital,
    hospitalUpdate: hospital.partial(),

    // AI endpoints: length caps keep paid prompts bounded.
    symptomQuery: z.object({
        symptomText: text(4000),
        duration: optText(100),
        severity: z.coerce.number().min(1).max(10).optional(),
        bodyArea: optText(100),
        location: optText(100),
        userProfileContext: z.unknown().optional()
    }),
    legacyQuery: z.object({ symptoms: text(4000) }),
    // options: the results of POST /api/analytics/compare
    hospitalCompare: z.object({
        comparisonType: z.enum(['hospital', 'treatment']),
        condition: text(200),
        treatment: optText(2000),
        options: z.array(z.object({
            entity: text(2000),
            totalCases: z.number(),
            successRate: z.number(),
            complicationRate: z.number(),
            avgRecoveryDays: z.number().nullable(),
            cost: z.object({ median: z.number(), lowest: z.number(), highest: z.number(), count: z.number() }).nullable()
        })).min(2).max(3)
    }),
    experienceDraft: z.object({
        condition: optText(200),
        symptoms: z.union([z.string().max(2000), z.array(z.string().max(200)).max(50)]).optional(),
        treatment: optText(2000),
        outcome: optText(100)
    }),
    chatContext: z.object({ messages: z.array(z.unknown()).max(100), otherUserName: optText(100) })
};
