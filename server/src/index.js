import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import prisma from './prisma.js';
import authRouter from './routes/auth.js';
import documentRouter from './routes/document.js';
import searchRouter from './routes/search.js';
import chatRouter from './routes/chat.js';
import assessmentRouter from './routes/assessment.js';
import gapRouter from './routes/gap.js';
import tutorRouter from './routes/tutor.js';

// Load environment variables from .env file
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Enable CORS and JSON body parsing
app.use(cors());
app.use(express.json());

// Authentication, Document, Search, Chat, Assessment, Gap & Tutor Routes
app.use('/api/auth', authRouter);
app.use('/api/documents', documentRouter);
app.use('/api/search', searchRouter);
app.use('/api/chat', chatRouter);
app.use('/api/assessments', assessmentRouter);
app.use('/api/gaps', gapRouter);
app.use('/api/tutor', tutorRouter);






/**
 * Requirement 6: Express health-check endpoint
 * GET /api/health
 */
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Knowledge OS backend is running successfully!',
    timestamp: new Date().toISOString(),
  });
});

/**
 * Requirement 7: Simple database connection test using Prisma
 * GET /api/db-health
 */
app.get('/api/db-health', async (req, res) => {
  try {
    // Execute a simple raw query to test database connectivity
    await prisma.$queryRaw`SELECT 1`;

    res.json({
      status: 'ok',
      database: 'connected',
      message: 'Successfully connected to PostgreSQL via Prisma!',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Database connection test failed:', error.message);
    res.status(500).json({
      status: 'error',
      database: 'disconnected',
      message: 'Failed to connect to PostgreSQL database.',
      error: error.message,
      tip: 'Check DATABASE_URL in server/.env and verify PostgreSQL service is running.',
    });
  }
});

// Start Express server
app.listen(PORT, () => {
  console.log(`\n=================================`);
  console.log(`🚀 Knowledge OS Backend Server`);
  console.log(`Listening on http://localhost:${PORT}`);
  console.log(`Health Check: http://localhost:${PORT}/api/health`);
  console.log(`DB Connectivity Test: http://localhost:${PORT}/api/db-health`);
  console.log(`=================================\n`);
});
