/**
 * Files experiences under one hospital name when they differ only in case or spacing,
 * and lists any hospital that experiences mention but the Hospitals page doesn't have.
 * Run once on a database with experiences saved before this existed. Safe to re-run.
 *
 * Usage (from server/, with MONGO_URI set in .env):
 *   npx tsx scripts/sync-hospital-names.ts
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import { syncHospitalNames } from '../src/utils/hospitalNames.js';

await mongoose.connect(process.env.MONGO_URI as string);
console.log(`Updated ${await syncHospitalNames()} experiences.`);
await mongoose.disconnect();
