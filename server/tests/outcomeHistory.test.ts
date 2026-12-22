import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import axios from 'axios';
import request from 'supertest';
import app from '../src/app.js';
import { bearer, makeUser, startDb, stopDb, tokenFor } from './helpers.js';

let auth: { Authorization: string };
let id: string;
const update = (fields: object) => request(app).put(`/api/experiences/${id}`).set(auth).send(fields);

beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
    vi.spyOn(axios, 'post').mockResolvedValue({ data: {} }); // AI indexing
    auth = bearer(tokenFor((await makeUser()).id));
    const res = await request(app).post('/api/experiences').set(auth).send({
        hospital: 'Apollo', condition: 'Migraine', symptoms: ['x'], treatment: 'Rest', outcome: 'ongoing', recoveryTime: '2 weeks'
    }).expect(201);
    id = res.body._id;
});

it('keeps each earlier outcome when it changes', async () => {
    await update({ outcome: 'improvement', recoveryTime: '1 month' }).expect(200);
    const res = await update({ outcome: 'success', recoveryTime: '3 months' }).expect(200);

    expect(res.body).toMatchObject({ outcome: 'success', recoveryTime: '3 months' });
    expect(res.body.outcomeHistory.map((h: any) => [h.outcome, h.recoveryTime])).toEqual([['ongoing', '2 weeks'], ['improvement', '1 month']]);
    expect(Number.isNaN(Date.parse(res.body.outcomeHistory[0].changedAt))).toBe(false);
});

it('adds nothing when the outcome stays the same', async () => {
    const res = await update({ outcome: 'ongoing', treatment: 'Rest and water' }).expect(200);
    expect(res.body.treatment).toBe('Rest and water');
    expect(res.body.outcomeHistory).toEqual([]);
});

it('does not let anyone write the history themselves', async () => {
    const res = await update({ outcomeHistory: [{ outcome: 'complication', recoveryTime: 'x' }] }).expect(200);
    expect(res.body.outcomeHistory).toEqual([]);
});
