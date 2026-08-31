import express from 'express';
import authController from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

// Register route
router.post('/register', (req, res) => authController.register(req, res));

// Login route
router.post('/login', (req, res) => authController.login(req, res));

// Logout route
router.post('/logout', (req, res) => authController.logout(req, res));

// Protected profile route
router.get('/me', authenticate, (req, res) => authController.getMe(req, res));

export default router;
