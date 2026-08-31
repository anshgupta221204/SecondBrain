import express from 'express';
import tutorController from '../controllers/tutor.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

// Require JWT authentication for AI tutor sessions
router.use(authenticate);

// Tutor Endpoints
router.post('/start', (req, res) => tutorController.start(req, res));
router.get('/sessions', (req, res) => tutorController.getSessions(req, res));
router.get('/:id', (req, res) => tutorController.getSession(req, res));
router.post('/:id/chat', (req, res) => tutorController.chat(req, res));
router.post('/:id/practice', (req, res) => tutorController.practice(req, res));

export default router;
