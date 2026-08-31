import express from 'express';
import assessmentController from '../controllers/assessment.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

// All assessment routes require JWT authentication
router.use(authenticate);

// Assessment Endpoints
router.post('/generate', (req, res) => assessmentController.generate(req, res));
router.get('/progress', (req, res) => assessmentController.getProgress(req, res));
router.get('/list', (req, res) => assessmentController.getAssessments(req, res));
router.get('/:id/next', (req, res) => assessmentController.getNextQuestion(req, res));
router.post('/:id/answer', (req, res) => assessmentController.submitAnswer(req, res));

export default router;
