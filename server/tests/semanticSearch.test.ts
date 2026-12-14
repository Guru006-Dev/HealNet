import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'axios';
import request from 'supertest';

const { generateAIResponse } = vi.hoisted(() => {
    process.env.AI_SERVICE_URL = 'http://ai.test';
    return { generateAIResponse: vi.fn(async (_prompt: string) => 'summary') };
});
vi.mock('../src/utils/aiService.js', () => ({ generateAIResponse, parseMedicalReport: vi.fn() }));

import app from '../src/app.js';
import Experience from '../src/models/Experience.js';
import { bearer, makeUser, startDb, stopDb, tokenFor } from './helpers.js';

const base = { hospital: 'Apollo', treatment: 'Rest', outcome: 'success', recoveryTime: '5 days' };
let userId: string;
let auth: { Authorization: string };

beforeAll(startDb);
afterAll(stopDb);

beforeEach(async () => {
    vi.restoreAllMocks();
    await Experience.deleteMany({});
    userId = (await makeUser()).id;
    auth = bearer(tokenFor(userId));
});

const make = (condition: string, symptoms: string[]) => Experience.create({ ...base, userId, condition, symptoms });
const ask = async (symptomText: string) => {
    const res = await request(app).post('/api/ai/query').set(auth).send({ symptomText }).expect(200);
    return res.body.similarExperiences.map((e: any) => e.condition);
};
const aiFinds = (...ids: string[]) => vi.spyOn(axios, 'post')
    .mockResolvedValue({ data: { results: ids.map(id => ({ experience_id: id, score: 0.5 })) } });

describe('symptom checker', () => {
    it('returns matches by meaning, closest first', async () => {
        const tension = await make('Tension headache', ['tight band']);
        const migraine = await make('Migraine', ['throbbing']);
        await make('Asthma', ['bright wheeze']); // shares a word with the query, but the AI service left it out
        const post = aiFinds(migraine.id, tension.id);

        expect(await ask('bright lights hurt')).toEqual(['Migraine', 'Tension headache']);
        expect(post.mock.calls[0]?.slice(0, 2)).toEqual(['http://ai.test/search', { text: 'bright lights hurt', top_k: 20 }]);
    });

    it('reports only real counts for matched conditions, no confidence score', async () => {
        const found = [await make('Migraine', ['throbbing']), await make('Migraine', ['nausea']), await make('Tension headache', ['tight band'])];
        aiFinds(...found.map(e => e.id));
        const res = await request(app).post('/api/ai/query').set(auth).send({ symptomText: 'my head hurts' }).expect(200);
        expect(res.body.matchedConditions).toEqual([
            { condition: 'Migraine', matchCount: 2 }, { condition: 'Tension headache', matchCount: 1 }
        ]);
    });

    it('gives a recovery time only when experiences report one', async () => {
        const query = () => request(app).post('/api/ai/query').set(auth).send({ symptomText: 'my head hurts' }).expect(200);
        aiFinds();
        expect((await query()).body.recoveryEstimate).toBeNull();
        expect(generateAIResponse.mock.lastCall?.[0]).not.toMatch(/recovery|null/i);

        aiFinds((await make('Migraine', ['throbbing'])).id);
        expect((await query()).body.recoveryEstimate).toBe('5 days avg');
        expect(generateAIResponse.mock.lastCall?.[0]).toContain('recovery: 5 days');
    });

    it('skips experiences that were deleted but are still in the index', async () => {
        const gone = await make('Migraine', ['throbbing']);
        const kept = await make('Tension headache', ['tight band']);
        await gone.deleteOne();
        aiFinds(gone.id, kept.id);
        expect(await ask('bright lights hurt')).toEqual(['Tension headache']);
    });

    it('uses keyword search when nothing matches by meaning', async () => {
        await make('Asthma', ['dry cough']);
        aiFinds();
        expect(await ask('cough')).toEqual(['Asthma']);
    });

    it('uses keyword search when the AI service is down, even with symbols in the text', async () => {
        await make('Migraine', ['throbbing pain (left side)']);
        vi.spyOn(axios, 'post').mockRejectedValue(new Error('connect ECONNREFUSED'));
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        expect(await ask('throbbing (left')).toEqual(['Migraine']);
        expect(JSON.stringify(log.mock.calls)).not.toContain('throbbing');
    });
});

describe('keeping the index current', () => {
    it('re-indexes an edited experience', async () => {
        const exp = await make('Migraine', ['throbbing']);
        const post = vi.spyOn(axios, 'post').mockResolvedValue({ data: {} });
        await request(app).put(`/api/experiences/${exp.id}`).set(auth).send({ condition: 'Cluster headache' }).expect(200);
        expect(post.mock.calls[0]?.[0]).toBe('http://ai.test/index');
        expect(post.mock.calls[0]?.[1]).toMatchObject({ experience_id: exp.id, text: expect.stringContaining('Cluster headache') });
    });

    it('removes an experience its owner deletes', async () => {
        const exp = await make('Migraine', ['throbbing']);
        const del = vi.spyOn(axios, 'delete').mockResolvedValue({ data: {} });
        await request(app).delete(`/api/experiences/${exp.id}`).set(auth).expect(200);
        expect(del.mock.calls.map(c => c[0])).toEqual([`http://ai.test/index/${exp.id}`]);
    });

    it('still deletes when the AI service is down', async () => {
        const exp = await make('Migraine', ['throbbing']);
        vi.spyOn(axios, 'delete').mockRejectedValue(new Error('connect ECONNREFUSED'));
        vi.spyOn(console, 'error').mockImplementation(() => {});
        await request(app).delete(`/api/experiences/${exp.id}`).set(auth).expect(200);
        expect(await Experience.countDocuments()).toBe(0);
    });

    it('removes experiences an admin takes down or bans', async () => {
        const removed = await make('Migraine', ['throbbing']);
        const banned = [await make('Asthma', ['cough']), await make('Dengue', ['fever'])];
        const admin = bearer(tokenFor((await makeUser({ role: 'admin' })).id));
        const del = vi.spyOn(axios, 'delete').mockResolvedValue({ data: {} });
        const act = (body: object) => request(app).patch('/api/admin/action').set(admin).send({ reason: 'spam', ...body }).expect(200);

        await act({ targetId: removed.id, actionType: 'remove', itemType: 'experience' });
        await act({ targetId: userId, actionType: 'ban', itemType: 'user' });

        expect(del.mock.calls.map(c => c[0]).sort()).toEqual([removed, ...banned].map(e => `http://ai.test/index/${e.id}`).sort());
        expect(await Experience.countDocuments()).toBe(0);
    });
});

it('logs a reason even when the connection error has no message', async () => {
    // What Node gives when localhost refuses on both IPv4 and IPv6.
    vi.spyOn(axios, 'post').mockRejectedValue(Object.assign(new Error(''), { code: 'ECONNREFUSED' }));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    await ask('cough');
    expect(log).toHaveBeenCalledWith(expect.any(String), 'ECONNREFUSED');
});
