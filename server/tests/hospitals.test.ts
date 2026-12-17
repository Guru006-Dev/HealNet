import { afterAll, beforeAll, expect, it } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import Experience from '../src/models/Experience.js';
import Hospital from '../src/models/Hospital.js';
import cache from '../src/utils/cache.js';
import { bearer, makeUser, startDb, stopDb, tokenFor } from './helpers.js';

beforeAll(startDb);
afterAll(stopDb);

it('lists hospitals with real case counts and positive-outcome rates', async () => {
    const userId = (await makeUser()).id;
    await Hospital.create([{ name: 'Apollo', city: 'Chennai', state: 'TN' }, { name: 'AIIMS', city: 'Delhi', state: 'DL' }]);
    for (const outcome of ['success', 'improvement', 'complication', 'ongoing']) {
        await Experience.create({ userId, hospital: 'Apollo', condition: 'Migraine', symptoms: ['x'], treatment: 'Rest', outcome, recoveryTime: '5 days' });
    }

    const res = await request(app).get('/api/hospitals/all').set(bearer(tokenFor(userId))).expect(200);
    expect(res.body.map((h: any) => [h.name, h.cases, h.score])).toEqual([['AIIMS', 0, null], ['Apollo', 4, 50]]);
});

it('ranks hospitals for one condition by how well their outcomes are supported', async () => {
    await Promise.all([Experience.deleteMany({}), Hospital.deleteMany({})]);
    cache.flushAll();
    const userId = (await makeUser()).id;
    await Hospital.create([{ name: 'Apollo' }, { name: 'AIIMS' }, { name: 'Manipal' }, { name: 'Fortis' }]);
    const share = (hospital: string, condition: string, outcome: string) =>
        Experience.create({ userId, hospital, condition, symptoms: ['x'], treatment: 'Rest', outcome, recoveryTime: '5 days' });
    await share('Manipal', 'Migraine', 'success');                                                   // 1 of 1
    for (let i = 0; i < 7; i++) await share('AIIMS', 'Migraine', i < 6 ? 'success' : 'complication'); // 6 of 7
    for (let i = 0; i < 4; i++) await share('Apollo', 'migraine', i < 2 ? 'success' : 'ongoing');      // 2 of 4, typed in lower case
    await share('Fortis', 'Asthma', 'success');                                                       // other condition

    const auth = bearer(tokenFor(userId));
    const res = await request(app).get('/api/hospitals/all?condition=MIGRAINE').set(auth).expect(200);
    expect(res.body.map((h: any) => [h.name, h.cases, h.score])).toEqual([['AIIMS', 7, 86], ['Manipal', 1, 100], ['Apollo', 4, 50]]);

    // the unfiltered list is unchanged, and isn't served from the filtered cache
    const all = await request(app).get('/api/hospitals/all').set(auth).expect(200);
    expect(all.body.map((h: any) => h.name)).toEqual(['AIIMS', 'Apollo', 'Fortis', 'Manipal']);
});

it('lists the conditions people have shared, most shared first, under their most common spelling', async () => {
    const userId = (await makeUser()).id;
    const res = await request(app).get('/api/hospitals/conditions').set(bearer(tokenFor(userId))).expect(200);
    expect(res.body).toEqual([{ condition: 'Migraine', cases: 12 }, { condition: 'Asthma', cases: 1 }]);
});
