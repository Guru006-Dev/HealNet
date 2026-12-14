/**
 * Adds every experience in the database to the AI service's search index. Run it once
 * after setting up the AI service, or after importing data or losing the index file.
 * Safe to re-run: entries that are already indexed are replaced.
 *
 * Usage (from server/, with the AI service running and MONGO_URI set in .env):
 *   npx tsx scripts/index-experiences.ts
 */
import 'dotenv/config';
import axios from 'axios';
import mongoose from 'mongoose';
import Experience from '../src/models/Experience.js';
import { AI_SERVICE_URL } from '../src/config/aiServiceUrl.js';
import { toIndexItem } from '../src/utils/experienceIndex.js';

await mongoose.connect(process.env.MONGO_URI as string);

let total = 0;
let batch: ReturnType<typeof toIndexItem>[] = [];
const flush = async () => {
    await axios.post(`${AI_SERVICE_URL}/index/batch`, batch);
    total += batch.length;
    batch = [];
};

try {
    for await (const exp of Experience.find()) {
        batch.push(toIndexItem(exp));
        if (batch.length === 200) await flush();
    }
    await flush();
    console.log(`Indexed ${total} experiences.`);
} catch (error: any) {
    // Message only: the full axios error contains patients' text.
    console.error(`Stopped after ${total} experiences: ${error.message}`);
    process.exitCode = 1;
} finally {
    await mongoose.disconnect();
}
