import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';
import type { Schema } from 'mongoose';

const PREFIX = 'enc:v1:';

/**
 * Returns the 32-byte data key from DATA_ENCRYPTION_KEY (base64). Like the JWT
 * secret there is no fallback: losing or changing this key makes stored health
 * data unreadable, so it must be set explicitly and backed up.
 */
export const getDataKey = (): Buffer => {
    const raw = process.env.DATA_ENCRYPTION_KEY || '';
    const key = Buffer.from(raw, 'base64');
    if (key.length !== 32) {
        throw new Error(
            'DATA_ENCRYPTION_KEY is missing or not 32 bytes of base64. Generate one with: ' +
            `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`
        );
    }
    return key;
};

export const isEncrypted = (value: unknown): boolean =>
    typeof value === 'string' && value.startsWith(PREFIX);

// AES-256-GCM: random IV per value, auth tag detects tampering.
export const encrypt = (value: unknown): unknown => {
    if (typeof value !== 'string' || value === '' || isEncrypted(value)) return value;
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', getDataKey(), iv);
    const body = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64');
};

// Plain (not yet migrated) values pass through unchanged.
export const decrypt = (value: unknown): unknown => {
    if (!isEncrypted(value)) return value;
    const buf = Buffer.from((value as string).slice(PREFIX.length), 'base64');
    const decipher = createDecipheriv('aes-256-gcm', getDataKey(), buf.subarray(0, 12));
    decipher.setAuthTag(buf.subarray(12, 28));
    return Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]).toString('utf8');
};

// Applies fn to every string at a dotted path, walking into arrays and subdocuments.
const mapPath = (obj: any, segs: string[], fn: (v: unknown) => unknown): void => {
    if (!obj || segs.length === 0) return;
    const head = segs[0] as string;
    const rest = segs.slice(1);
    const value = obj[head];
    if (value == null) return;
    if (rest.length === 0) {
        if (Array.isArray(value)) {
            for (let i = 0; i < value.length; i++) value[i] = fn(value[i]);
        } else {
            obj[head] = fn(value);
        }
        return;
    }
    for (const child of Array.isArray(value) ? value : [value]) mapPath(child?._doc ?? child, rest, fn);
};

/**
 * Mongoose plugin: values at `paths` are stored encrypted and are plain text on
 * every loaded or saved document, so controllers never see ciphertext.
 * Only save() encrypts: query updates (updateOne, findOneAndUpdate, ...) of
 * these paths would store plain text and must not be used for them.
 */
export const encryptedFields = (schema: Schema, paths: string[]): void => {
    const apply = (doc: any, fn: (v: unknown) => unknown) => {
        for (const path of paths) mapPath(doc._doc, path.split('.'), fn);
    };
    schema.post('init', (doc: any) => apply(doc, decrypt));
    schema.pre('save', function (this: any) { apply(this, encrypt); });
    schema.post('save', (doc: any) => apply(doc, decrypt));
};
