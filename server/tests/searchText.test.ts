import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import Experience from '../src/models/Experience.js';
import Hospital from '../src/models/Hospital.js';
import { bearer, makeUser, startDb, stopDb, tokenFor } from './helpers.js';

let auth: { Authorization: string };

beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
    await Promise.all([Experience.deleteMany({}), Hospital.deleteMany({})]);
    const user = await makeUser();
    auth = bearer(tokenFor(user.id));
    await Hospital.create({ name: 'Apollo Hospitals', city: 'Chennai' });
    await Experience.create({
        userId: user.id, hospital: 'Apollo Hospitals', city: 'Chennai', condition: 'Migraine',
        symptoms: ['headache'], treatment: 'Rest (C++ plan)', outcome: 'success', recoveryTime: '5 days'
    });
});

// Each typed value is searched for as written: brackets don't crash, and "." or ".*" match only themselves.
const searches: [string, string][] = [
    ['search', '/api/search?q=$&city=$&treatment=$&condition=$&hospital=$'],
    ['feed filters', '/api/experiences/feed?condition=$&hospital=$&city=$'],
    ['hospital lookup', '/api/hospitals?query=$'],
    ['treatment success', '/api/analytics/treatment-success?condition=$'],
    ['user search', '/api/users/search?q=$'],
];

for (const [name, url] of searches) {
    it(`${name}: brackets and wildcards are plain text`, async () => {
        for (const text of ['(', 'a[', '.*']) {
            const res = await request(app).get(url.replaceAll('$', encodeURIComponent(text))).set(auth);
            expect(res.status, `${text} -> ${JSON.stringify(res.body)}`).toBe(200);
            expect(JSON.stringify(res.body)).not.toContain('Migraine');
        }
    });
}

it('still finds text that contains brackets', async () => {
    const res = await request(app).get('/api/search?q=' + encodeURIComponent('(C++')).expect(200);
    expect(JSON.stringify(res.body)).toContain('Migraine');
});

it('compare treats typed condition and location as plain text', async () => {
    for (const text of ['(', '.*']) {
        const res = await request(app).post('/api/analytics/compare')
            .send({ comparisonType: 'hospital', comparisonList: ['Apollo Hospitals'], condition: text, location: text });
        expect(res.status, JSON.stringify(res.body)).toBe(200);
        expect(JSON.stringify(res.body)).not.toContain('Apollo Hospitals"');
    }
});
