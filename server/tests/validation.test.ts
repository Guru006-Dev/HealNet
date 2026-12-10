import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import Experience from '../src/models/Experience.js';
import { bearer, makeUser, startDb, stopDb, tokenFor } from './helpers.js';

beforeAll(startDb);
afterAll(stopDb);

const goodExperience = {
    hospital: 'City Hospital',
    condition: 'Asthma',
    symptoms: ['wheezing'],
    treatment: 'Inhaler',
    outcome: 'improvement',
    recoveryTime: '2 weeks'
};

describe('request validation', () => {
    it('rejects a malformed body with 400 and field errors', async () => {
        const res = await request(app).post('/api/auth/register').send({ name: 'A', email: 'not-an-email', password: 'short' });
        expect(res.status).toBe(400);
        const fields = res.body.errors.map((e: { field: string }) => e.field);
        expect(fields).toEqual(expect.arrayContaining(['email', 'password']));
    });

    it('requires an email or a phone to register', async () => {
        const res = await request(app).post('/api/auth/register').send({ name: 'A', password: 'Password123!' });
        expect(res.status).toBe(400);
    });

    it('rejects an invalid enum value', async () => {
        const user = await makeUser();
        const res = await request(app).post('/api/experiences').set(bearer(tokenFor(user.id)))
            .send({ ...goodExperience, outcome: 'cured forever' });
        expect(res.status).toBe(400);
    });

    it('rejects an invalid id before it reaches the database', async () => {
        const user = await makeUser();
        const res = await request(app).post('/api/messages').set(bearer(tokenFor(user.id)))
            .send({ receiverId: 'not-an-id', content: 'hi' });
        expect(res.status).toBe(400);
    });

    it('caps the size of paid AI prompts', async () => {
        const user = await makeUser();
        const res = await request(app).post('/api/ai/query').set(bearer(tokenFor(user.id)))
            .send({ symptomText: 'x'.repeat(4001) });
        expect(res.status).toBe(400);
    });

    it('accepts an experience with no symptoms (the form allows it)', async () => {
        const user = await makeUser();
        const res = await request(app).post('/api/experiences').set(bearer(tokenFor(user.id)))
            .send({ ...goodExperience, symptoms: [] });
        expect(res.status).toBe(201);
    });

    it('accepts a valid body', async () => {
        const user = await makeUser();
        const res = await request(app).post('/api/experiences').set(bearer(tokenFor(user.id))).send(goodExperience);
        expect(res.status).toBe(201);
        expect(res.body.condition).toBe('Asthma');
    });
});

describe('mass assignment', () => {
    it('drops counters and ownership fields from an experience update', async () => {
        const owner = await makeUser();
        const other = await makeUser();
        const auth = bearer(tokenFor(owner.id));
        const created = await request(app).post('/api/experiences').set(auth).send(goodExperience);

        const res = await request(app).put(`/api/experiences/${created.body._id}`).set(auth).send({
            treatment: 'Steroid inhaler',
            helpfulCount: 9999,
            likeCount: 9999,
            userId: other.id
        });

        expect(res.status).toBe(200);
        const stored = await Experience.findById(created.body._id);
        expect(stored?.treatment).toBe('Steroid inhaler');
        expect(stored?.helpfulCount).toBe(0);
        expect(stored?.likeCount).toBe(0);
        expect(stored?.userId.toString()).toBe(owner.id);
    });

    it('drops unknown fields from a health log', async () => {
        const user = await makeUser();
        const res = await request(app).post('/api/users/health-logs').set(bearer(tokenFor(user.id)))
            .send({ recordType: 'blood pressure', value: '120/80', isAdmin: true });
        expect(res.status).toBe(201);
        expect(res.body.isAdmin).toBeUndefined();
        expect(res.body.value).toBe('120/80');
    });
});

describe('URL fields (XSS)', () => {
    it.each(['javascript:alert(1)', 'data:text/html,<script>alert(1)</script>', 'not a url'])(
        'rejects profilePicture %s', async (bad) => {
            const user = await makeUser();
            const res = await request(app).put('/api/profile').set(bearer(tokenFor(user.id)))
                .send({ profilePicture: bad });
            expect(res.status).toBe(400);
            expect(res.body.errors[0].field).toBe('profilePicture');
        });

    it('accepts an https profilePicture and an empty one', async () => {
        const user = await makeUser();
        for (const ok of ['https://example.com/me.png', '']) {
            const res = await request(app).put('/api/profile').set(bearer(tokenFor(user.id)))
                .send({ profilePicture: ok });
            expect(res.status).toBe(200);
        }
    });

    it('rejects a javascript: hospital website', async () => {
        const admin = await makeUser({ role: 'admin' });
        const res = await request(app).post('/api/hospitals').set(bearer(tokenFor(admin.id)))
            .send({ name: 'Test Hospital', city: 'Chennai', website: 'javascript:alert(1)' });
        expect(res.status).toBe(400);
        expect(res.body.errors[0].field).toBe('website');
    });
});
