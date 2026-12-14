import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import axios from 'axios';
import request from 'supertest';

// Must be set before the app module is imported.
vi.hoisted(() => { process.env.AI_SERVICE_URL = 'http://ai.example.test:9000'; });

import app from '../src/app.js';
import { bearer, makeUser, startDb, stopDb, tokenFor } from './helpers.js';

beforeAll(startDb);
afterAll(stopDb);

const experience = { hospital: 'Apollo', condition: 'Asthma', symptoms: ['cough'], treatment: 'Inhaler', outcome: 'success', recoveryTime: '5 days' };

it('uses AI_SERVICE_URL for indexing and transcription', async () => {
    const post = vi.spyOn(axios, 'post').mockResolvedValue({ data: { text: 'hello' } });
    const auth = bearer(tokenFor((await makeUser()).id));

    await request(app).post('/api/experiences').set(auth).send(experience).expect(201);
    await request(app).post('/api/voice/transcribe').set(auth).attach('audio', Buffer.from('x'), 'a.webm').expect(200);

    expect(post.mock.calls.map(c => c[0])).toEqual([
        'http://ai.example.test:9000/index', 'http://ai.example.test:9000/transcribe'
    ]);
});

it('still saves the experience when the AI service is down, without logging its text', async () => {
    vi.spyOn(axios, 'post').mockRejectedValue(Object.assign(new Error('connect ECONNREFUSED'), { config: { data: 'Asthma' } }));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});

    await request(app).post('/api/experiences').set(bearer(tokenFor((await makeUser()).id))).send(experience).expect(201);

    expect(JSON.stringify(log.mock.calls)).toContain('ECONNREFUSED');
    expect(JSON.stringify(log.mock.calls)).not.toContain('Asthma');
});
