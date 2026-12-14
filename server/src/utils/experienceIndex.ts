import axios from 'axios';
import { AI_SERVICE_URL } from '../config/aiServiceUrl.js';
import { IExperience } from '../models/Experience.js';

// The index only improves search, so an AI service failure must never fail or hang a request.
const TIMEOUT_MS = 5000;

// Message only: the full axios error contains the patient's text.
const logFailure = (action: string, error: any) =>
    console.error(`[AI Indexing Error] Could not ${action}:`, error.message || error.code);

export const toIndexItem = (exp: IExperience) => ({
    text: `Condition: ${exp.condition}. Symptoms: ${exp.symptoms.join(', ')}. Treatment: ${exp.treatment}. Description: ${exp.description || ''}`,
    experience_id: String(exp._id)
});

/** Adds an experience to the search index, replacing its previous entry. */
export const indexExperience = async (exp: IExperience): Promise<void> => {
    try {
        await axios.post(`${AI_SERVICE_URL}/index`, toIndexItem(exp), { timeout: TIMEOUT_MS });
    } catch (error) {
        logFailure('index experience', error);
    }
};

export const removeFromIndex = async (experienceIds: unknown[]): Promise<void> => {
    await Promise.all(experienceIds.map(id =>
        axios.delete(`${AI_SERVICE_URL}/index/${id}`, { timeout: TIMEOUT_MS })
            .catch(error => logFailure('remove experience', error))
    ));
};

/** IDs of experiences similar in meaning, closest first. Empty when none match or the AI service is down. */
export const findSimilarIds = async (text: string, limit: number): Promise<string[]> => {
    try {
        const { data } = await axios.post(`${AI_SERVICE_URL}/search`, { text, top_k: limit }, { timeout: TIMEOUT_MS });
        return data.results.map((r: { experience_id: string }) => r.experience_id);
    } catch (error) {
        logFailure('search', error);
        return [];
    }
};
