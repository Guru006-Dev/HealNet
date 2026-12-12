import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import User from '../src/models/User.js';
import { decrypt, encrypt } from '../src/config/encryption.js';
import { bearer, makeUser, startDb, stopDb, tokenFor } from './helpers.js';

beforeAll(startDb);
afterAll(stopDb);

const raw = (collection: string, id: unknown) =>
    mongoose.connection.collection(collection).findOne({ _id: new mongoose.Types.ObjectId(String(id)) });
const enc = (v: unknown) => expect(String(v)).toMatch(/^enc:v1:/);

describe('field encryption', () => {
    it('round-trips text and leaves non-strings alone', () => {
        const c = encrypt('Penicillin') as string;
        expect(c).not.toContain('Penicillin');
        expect(encrypt('Penicillin')).not.toBe(c); // random IV
        expect(decrypt(c)).toBe('Penicillin');
        expect(encrypt(c)).toBe(c); // never double-encrypts
        expect(decrypt('legacy plain text')).toBe('legacy plain text');
        expect(encrypt('')).toBe('');
    });

    it('rejects tampered ciphertext', () => {
        const c = encrypt('Asthma') as string;
        const flipped = c.slice(0, -2) + (c.endsWith('A') ? 'B' : 'A') + c.slice(-1);
        expect(() => decrypt(flipped)).toThrow();
    });

    it('stores the health profile encrypted and returns it in plain text', async () => {
        const user = await makeUser({ phone: '+91 90000 00009' });
        const auth = bearer(tokenFor(user.id));
        await request(app).patch('/api/users/health-profile').set(auth)
            .send({ ageGroup: 'adult', chronicConditions: ['Asthma'], allergies: ['Penicillin'] }).expect(200);

        const stored: any = await raw('users', user.id);
        enc(stored.healthProfile.chronicConditions[0]);
        enc(stored.healthProfile.allergies[0]);
        expect(stored.healthProfile.ageGroup).toBe('adult');

        const res = await request(app).get('/api/users/health-profile').set(auth).expect(200);
        expect(res.body.profile.allergies).toEqual(['Penicillin']);
        expect(res.body.profile.chronicConditions).toEqual(['Asthma']);

        // The Medical ID page reads the same fields.
        const tok = await request(app).post('/api/users/emergency-token/rotate').set(auth).expect(200);
        const pub = await request(app).get(`/api/users/emergency-info/${tok.body.token}`).expect(200);
        expect(pub.body.healthProfile.allergies).toEqual(['Penicillin']);
    });

    it('encrypts health logs on create and on edit', async () => {
        const user = await makeUser();
        const auth = bearer(tokenFor(user.id));
        const created = await request(app).post('/api/users/health-logs').set(auth)
            .send({ recordType: 'Vitals', value: '120/80', unit: 'mmHg', notes: 'after walk' }).expect(201);
        expect(created.body.value).toBe('120/80');

        const edited = await request(app).patch(`/api/users/health-logs/${created.body._id}`).set(auth)
            .send({ value: '118/76' }).expect(200);
        expect(edited.body.value).toBe('118/76');
        expect(edited.body.notes).toBe('after walk');

        const log: any = (await raw('users', user.id))!.healthLogs[0];
        enc(log.recordType); enc(log.value); enc(log.notes);
        expect(log.unit).toBe('mmHg');
        expect(decrypt(log.value)).toBe('118/76');
    });

    it('stores messages encrypted and returns them in plain text', async () => {
        const a = await makeUser();
        const b = await makeUser();
        const sent = await request(app).post('/api/messages').set(bearer(tokenFor(a.id)))
            .send({ receiverId: b.id, content: 'my test results came back' }).expect(201);
        expect(sent.body.content).toBe('my test results came back');
        enc((await raw('messages', sent.body._id))!.content);

        const convo = await request(app).get(`/api/messages/${a.id}`).set(bearer(tokenFor(b.id))).expect(200);
        expect(convo.body[0].content).toBe('my test results came back');
    });

    it('reads plain-text data saved before encryption and encrypts it on re-save', async () => {
        const user = await makeUser();
        await mongoose.connection.collection('users').updateOne(
            { _id: user._id }, { $set: { 'healthProfile.allergies': ['Latex'] } });
        const loaded = await User.findById(user.id);
        expect(loaded!.healthProfile!.allergies).toEqual(['Latex']);
        loaded!.markModified('healthProfile');
        await loaded!.save();
        enc((await raw('users', user.id) as any).healthProfile.allergies[0]);
    });
});
