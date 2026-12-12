import mongoose, { Document, Schema } from 'mongoose';
import { encryptedFields } from '../config/encryption.js';

export interface IUser extends Document {
    name?: string;
    username?: string;
    email?: string;
    phone?: string;
    password?: string;
    bio?: string;
    profilePicture?: string;
    location?: string;
    contactEmail?: string;
    contactPhone?: string;
    allowMessages?: boolean;
    role: 'user' | 'admin';
    isAnonymous: boolean;
    contributorBadge: 'new' | 'contributor' | 'verified';
    credentialPoints: number;
    moderationCount: number;
    healthProfile?: {
        ageGroup?: string;
        biologicalSex?: string;
        chronicConditions?: string[];
        allergies?: string[];
        pastSurgeries?: string[];
        lifestyleIndicators?: string[];
        aiPersonalizationEnabled?: boolean;
    };
    healthLogs: {
        _id?: string;
        recordType: string;
        value: string;
        unit?: string;
        date?: Date;
        notes?: string;
    }[];
    emergencyToken?: string;
    mfaEnabled: boolean;
    mfaSecret?: string;
    backupCodes?: string[];
    createdAt: Date;
}

const UserSchema: Schema = new Schema({
    name: { type: String },
    username: { type: String, unique: true, sparse: true },
    email: { type: String, unique: true, sparse: true },
    phone: { type: String, unique: true, sparse: true },
    password: { type: String, required: true },
    bio: { type: String, default: '' },
    profilePicture: { type: String, default: '' },
    location: { type: String, default: '' },
    contactEmail: { type: String, default: '' },
    contactPhone: { type: String, default: '' },
    allowMessages: { type: Boolean, default: true },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    isAnonymous: { type: Boolean, default: false },
    contributorBadge: { type: String, enum: ['new', 'contributor', 'verified'], default: 'new' },
    credentialPoints: { type: Number, default: 0 },
    moderationCount: { type: Number, default: 0 },
    healthProfile: {
        ageGroup: { type: String },
        biologicalSex: { type: String },
        chronicConditions: [{ type: String }],
        allergies: [{ type: String }],
        pastSurgeries: [{ type: String }],
        lifestyleIndicators: [{ type: String }],
        aiPersonalizationEnabled: { type: Boolean, default: false }
    },
    healthLogs: [{
        recordType: { type: String, required: true },
        value: { type: String, required: true },
        unit: { type: String },
        date: { type: Date, default: Date.now },
        notes: { type: String }
    }],
    // Random, revocable token used in the Medical ID QR code. Never selected
    // by default, so it can't leak through ordinary user queries.
    emergencyToken: { type: String, unique: true, sparse: true, select: false },
    mfaEnabled: { type: Boolean, default: false },
    mfaSecret: { type: String, select: false },
    backupCodes: [{ type: String, select: false }],
    createdAt: { type: Date, default: Date.now },
});

// Medical details are stored encrypted at rest (see config/encryption.ts).
encryptedFields(UserSchema, [
    'healthProfile.chronicConditions', 'healthProfile.allergies',
    'healthProfile.pastSurgeries', 'healthProfile.lifestyleIndicators',
    'healthLogs.recordType', 'healthLogs.value', 'healthLogs.notes'
]);

export default mongoose.model<IUser>('User', UserSchema);
