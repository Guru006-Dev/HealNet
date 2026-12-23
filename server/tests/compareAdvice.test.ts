import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import request from 'supertest';

const generateAIResponse = vi.hoisted(() => vi.fn());
vi.mock('../src/utils/aiService.js', () => ({ generateAIResponse, parseMedicalReport: vi.fn() }));

import app from '../src/app.js';
import Experience from '../src/models/Experience.js';
import { bearer, makeUser, startDb, stopDb, tokenFor } from './helpers.js';

let auth: { Authorization: string };
const advice = (body: object) => request(app).post('/api/ai/hospital-compare').set(auth).send(body);

beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
    generateAIResponse.mockReset().mockResolvedValue('Advice');
    auth = bearer(tokenFor((await makeUser()).id));
});

it('gives advice on every option, using exactly what the comparison returned', async () => {
    const userId = (await makeUser()).id;
    for (const [hospital, costRange] of [['Apollo', '80000'], ['AIIMS', '25000'], ['Fortis', 'medium']] as const) {
        await Experience.create({ userId, hospital, costRange, condition: 'Arthritis', symptoms: ['x'], treatment: 'Surgery', outcome: 'success', recoveryTime: 'still sore' });
    }
    const compared = await request(app).post('/api/analytics/compare')
        .send({ comparisonType: 'hospital', comparisonList: ['Apollo', 'AIIMS', 'Fortis'] }).expect(200);

    const res = await advice({ comparisonType: 'hospital', condition: 'Arthritis', treatment: 'Surgery', options: compared.body.rankedResults }).expect(200);
    expect(res.body.insight).toBe('Advice');
    const prompt = generateAIResponse.mock.calls[0]![0];
    for (const part of ['Apollo', 'AIIMS', 'Fortis', '80000', '25000', 'Arthritis', 'Surgery']) expect(prompt).toContain(part);
});

it('refuses anything but 2 or 3 results, so a paid prompt stays small', async () => {
    const option = { entity: 'A', totalCases: 1, successRate: 100, complicationRate: 0, avgRecoveryDays: null, cost: null };
    for (const options of [[option], Array(4).fill(option), [option, { ...option, entity: 'x'.repeat(2001) }], ['A', 'B']]) {
        await advice({ comparisonType: 'hospital', condition: 'Arthritis', options }).expect(400);
    }
    expect(generateAIResponse).not.toHaveBeenCalled();
});
