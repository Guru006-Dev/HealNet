import express from 'express';
import { validate, schemas } from '../middleware/validate.js';
import { analyzeSymptoms } from '../controllers/queryController.js';

const router = express.Router();

router.post('/', validate(schemas.legacyQuery) as any, analyzeSymptoms as any);

export default router;
