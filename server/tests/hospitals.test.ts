import { afterAll, beforeAll, expect, it } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import Experience from '../src/models/Experience.js';
import Hospital from '../src/models/Hospital.js';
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
