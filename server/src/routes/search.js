import express from 'express';
import searchController from '../controllers/search.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

// Require JWT authentication for semantic search
router.use(authenticate);

// POST /api/search
router.post('/', (req, res) => searchController.search(req, res));

export default router;
