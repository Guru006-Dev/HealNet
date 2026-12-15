import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import axios from 'axios';
import request from 'supertest';
import app from '../src/app.js';
import Experience from '../src/models/Experience.js';
import Hospital from '../src/models/Hospital.js';
import { syncHospitalNames } from '../src/utils/hospitalNames.js';
import { bearer, makeUser, startDb, stopDb, tokenFor } from './helpers.js';

let userId: string;
let auth: { Authorization: string };
const base = { condition: 'Migraine', symptoms: ['x'], treatment: 'Rest', outcome: 'success', recoveryTime: '5 days' };
const share = (fields: object) => request(app).post('/api/experiences').set(auth).send({ ...base, ...fields }).expect(201);

beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
    vi.spyOn(axios, 'post').mockResolvedValue({ data: {} }); // AI indexing
    await Promise.all([Experience.deleteMany({}), Hospital.deleteMany({})]);
    await Hospital.create({ name: 'Apollo Hospitals', city: 'Chennai', state: 'Tamil Nadu' });
    userId = (await makeUser()).id;
    auth = bearer(tokenFor(userId));
});

it('files differently typed names under the existing hospital', async () => {
    const res = await share({ hospital: '  apollo   HOSPITALS ' });
    expect(res.body.hospital).toBe('Apollo Hospitals');
    expect(await Hospital.countDocuments()).toBe(1);
});

it('adds a hospital nobody has listed yet, so it shows on the Hospitals page', async () => {
    await share({ hospital: 'Sankara Nethralaya', city: 'Chennai' });
    const list = (await request(app).get('/api/hospitals/all').set(auth).expect(200)).body;
    expect(list.map((h: any) => [h.name, h.city, h.cases])).toEqual([['Apollo Hospitals', 'Chennai', 0], ['Sankara Nethralaya', 'Chennai', 1]]);
});

it('matches names when an experience is edited', async () => {
    const { body } = await share({ hospital: 'Apollo Hospitals' });
    const res = await request(app).put(`/api/experiences/${body._id}`).set(auth).send({ hospital: 'APOLLO hospitals' }).expect(200);
    expect(res.body.hospital).toBe('Apollo Hospitals');
});

it('fixes experiences saved before names were matched', async () => {
    await Experience.insertMany(['apollo hospitals', 'Kauvery  Hospital', 'kauvery hospital'].map(hospital => ({ ...base, userId, hospital })));
    expect(await syncHospitalNames()).toBe(3);
    expect((await Experience.find().sort({ hospital: 1 })).map(e => e.hospital)).toEqual(['Apollo Hospitals', 'Kauvery Hospital', 'Kauvery Hospital']);
    expect(await Hospital.countDocuments()).toBe(2);
    expect(await syncHospitalNames()).toBe(0);
});
