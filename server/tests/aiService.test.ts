import { beforeEach, describe, expect, it, vi } from 'vitest';

const { calls, generate } = vi.hoisted(() => ({ calls: [] as string[], generate: vi.fn() }));

vi.mock('@google/generative-ai', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    GoogleGenerativeAI: class {
        getGenerativeModel({ model }: { model: string }) {
            return { generateContent: () => { calls.push(model); return generate(model); } };
        }
    }
}));

import { generateAIResponse, parseMedicalReport } from '../src/utils/aiService.js';

const reply = (text: string) => ({ response: { text: () => text } });

beforeEach(() => {
    calls.length = 0;
    generate.mockReset();
    vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('Gemini models', () => {
    it('uses only the primary model when it answers', async () => {
        generate.mockReturnValue(reply('Drink water.'));
        expect(await generateAIResponse('tip')).toBe('Drink water.');
        expect(calls).toEqual(['gemini-3.8-flash']);
    });

    it('falls back to a different model when the primary fails', async () => {
        generate.mockRejectedValueOnce(new Error('404 model not found')).mockResolvedValue(reply('{"value":"120/80"}'));
        expect(await generateAIResponse('tip')).toBe('{"value":"120/80"}');

        generate.mockRejectedValueOnce(new Error('404 model not found'));
        expect(await parseMedicalReport(Buffer.from('x'), 'image/png')).toEqual({ value: '120/80' });

        expect(calls).toEqual(['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.5-flash-lite']);
    });
});
