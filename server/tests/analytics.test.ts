import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'axios';
import request from 'supertest';

vi.mock('../src/utils/aiService.js', () => ({ generateAIResponse: async () => 'summary', parseMedicalReport: vi.fn() }));

import app from '../src/app.js';
import Experience from '../src/models/Experience.js';
import { bearer, makeUser, startDb, stopDb, tokenFor } from './helpers.js';

let userId: string;
const make = (fields: object) => Experience.create({
    userId, hospital: 'Apollo', condition: 'Migraine', symptoms: ['throbbing'], treatment: 'Rest', outcome: 'success', recoveryTime: '5 days', ...fields
});

beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
    vi.restoreAllMocks();
    await Experience.deleteMany({});
    userId = (await makeUser()).id;
});

describe('with no data', () => {
    it.each(['/api/analytics/trending-conditions', '/api/analytics/treatment-success?condition=Migraine', '/api/analytics/hospital-trust'])(
        '%s returns nothing instead of invented numbers', async (url) => {
            expect((await request(app).get(url).expect(200)).body).toEqual([]);
        });
});

describe('community trends', () => {
    const trends = async () => (await request(app).get('/api/ai/trends').set(bearer(tokenFor(userId))).expect(200)).body.trends;

    it('are empty with no data', async () => {
        expect(await trends()).toEqual([]);
    });

    it('come from real experiences', async () => {
        for (const outcome of ['success', 'success', 'improvement', 'complication', 'success']) await make({ treatment: 'Triptans', outcome });
        await make({ treatment: 'Rest', condition: 'Asthma', outcome: 'success' });
        expect(await trends()).toEqual([
            'Trend: Triptans helped 4 of 5 people who shared it.',
            'Most shared: Migraine, 5 experiences in the last 30 days.'
        ]);
    });
});

it('counts every hospital in the overview stats', async () => {
    for (let i = 0; i < 12; i++) await make({ hospital: `Hospital ${i}` });
    expect((await request(app).get('/api/analytics').expect(200)).body.stats.hospitals).toBe(12);
});

describe('recovery times in weeks and months', () => {
    it('are averaged as days in the symptom checker', async () => {
        const ids = [(await make({ recoveryTime: '3 weeks' })).id, (await make({ recoveryTime: '1 week' })).id, (await make({ recoveryTime: 'ongoing' })).id];
        vi.spyOn(axios, 'post').mockResolvedValue({ data: { results: ids.map(id => ({ experience_id: id })) } });
        const res = await request(app).post('/api/ai/query').set(bearer(tokenFor(userId))).send({ symptomText: 'headache' }).expect(200);
        expect(res.body.recoveryEstimate).toBe('14 days avg');
    });

    it('are averaged as days when comparing, leaving out unreadable ones', async () => {
        await make({ hospital: 'Apollo', recoveryTime: '2 months' });
        await make({ hospital: 'Apollo', recoveryTime: 'ongoing' });
        await make({ hospital: 'AIIMS', recoveryTime: '10 days' });
        await make({ hospital: 'Fortis', recoveryTime: 'still recovering' });
        const res = await request(app).post('/api/analytics/compare')
            .send({ comparisonType: 'hospital', comparisonList: ['Apollo', 'AIIMS', 'Fortis'], filters: { priority: 'fastestRecovery' } }).expect(200);
        expect(res.body.rankedResults.map((r: any) => [r.entity, r.avgRecoveryDays])).toEqual([['AIIMS', 10], ['Apollo', 60], ['Fortis', null]]);
        expect(res.body.rankedResults[0]).not.toHaveProperty('recoveryTimes');
    });
});

describe('cost comparison', () => {
    it('compares what people paid for one treatment, cheapest first and unknown costs last', async () => {
        await make({ hospital: 'Fortis', treatment: 'Surgery', costRange: 'medium' });
        await make({ hospital: 'Apollo', treatment: 'Surgery', costRange: '80000' });
        await make({ hospital: 'Apollo', treatment: 'Tablets', costRange: '200' });
        await make({ hospital: 'AIIMS', treatment: 'surgery', costRange: '20000-30000' });

        const res = await request(app).post('/api/analytics/compare').send({
            comparisonType: 'hospital', comparisonList: ['Apollo', 'AIIMS', 'Fortis'], treatment: 'Surgery', filters: { priority: 'lowestCost' }
        }).expect(200);
        expect(res.body.rankedResults.map((r: any) => [r.entity, r.cost?.median ?? null, r.totalCases]))
            .toEqual([['AIIMS', 25000, 1], ['Apollo', 80000, 1], ['Fortis', null, 1]]);
    });
});

describe('treatment success ranking', () => {
    it('ranks a well-tested treatment above a single lucky case', async () => {
        await make({ treatment: 'One-off remedy' });                                     // 1 of 1
        for (let i = 0; i < 7; i++) await make({ treatment: 'Triptans', outcome: i < 6 ? 'success' : 'no improvement' }); // 6 of 7
        for (let i = 0; i < 4; i++) await make({ treatment: 'Mixed', outcome: i < 2 ? 'success' : 'no improvement' });   // 2 of 4

        const res = await request(app).get('/api/analytics/treatment-success?condition=Migraine').expect(200);
        expect(res.body.map((t: any) => [t.treatment, Math.round(t.successRate), t.sampleSize]))
            .toEqual([['Triptans', 86, 7], ['One-off remedy', 100, 1], ['Mixed', 50, 4]]);
    });
});
