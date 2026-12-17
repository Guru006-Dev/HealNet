import express from 'express';
import { validate, schemas } from '../middleware/validate.js';
import { searchHospitals, getAllHospitals, addHospital, getHospitalById, updateHospital, getHospitalInsights, getConditions } from '../controllers/hospitalController.js';
import { getHospitalTrustScores } from '../controllers/analyticsController.js';
import { protect, admin } from '../middleware/authMiddleware.js';

const router = express.Router();

// Trust score route (as specified in the template)
router.get('/trust-score', getHospitalTrustScores as any);

router.get('/', searchHospitals as any);
router.get('/all', protect as any, getAllHospitals as any);
router.get('/conditions', protect as any, getConditions as any);
router.post('/', protect as any, validate(schemas.hospital) as any, addHospital as any);

router.get('/:id/insights', getHospitalInsights as any);
router.get('/:id', getHospitalById as any);
router.put('/:id', protect as any, admin as any, validate(schemas.hospitalUpdate) as any, updateHospital as any);

export default router;
