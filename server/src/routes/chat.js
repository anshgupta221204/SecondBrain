import express from 'express';
import ragController from '../controllers/rag.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

// Require JWT authentication for AI chat
router.use(authenticate);

// POST /api/chat
router.post('/', (req, res) => ragController.ask(req, res));

export default router;
