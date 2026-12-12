/**
 * One-time migration: encrypts health data and messages saved before field
 * encryption existed. Safe to re-run: values that are already encrypted are skipped.
 *
 * Usage (from server/, with MONGO_URI and DATA_ENCRYPTION_KEY set in .env):
 *   npx tsx scripts/encrypt-existing-data.ts
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import User from '../src/models/User.js';
import Message from '../src/models/Message.js';
import { getDataKey } from '../src/config/encryption.js';

getDataKey();
await mongoose.connect(process.env.MONGO_URI as string);

// Loading decrypts (or passes plain text through); marking the paths modified
// makes save() write every value back through the encrypt hook.
let users = 0;
for await (const user of User.find()) {
    user.markModified('healthProfile');
    user.markModified('healthLogs');
    await user.save({ validateBeforeSave: false });
    users++;
}
let messages = 0;
for await (const msg of Message.find()) {
    msg.markModified('content');
    await msg.save({ validateBeforeSave: false });
    messages++;
}

console.log(`Encrypted data for ${users} users and ${messages} messages.`);
await mongoose.disconnect();
