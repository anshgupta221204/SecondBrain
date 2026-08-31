import express from 'express';
import gapController from '../controllers/gap.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

// Require JWT authentication for gap analysis
router.use(authenticate);

// Gap Endpoints
router.post('/analyze', (req, res) => gapController.analyze(req, res));
router.get('/history', (req, res) => gapController.getHistory(req, res));

export default router;
