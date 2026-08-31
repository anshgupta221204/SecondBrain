import express from 'express';
import multer from 'multer';
import documentController from '../controllers/document.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

// Multer in-memory storage configuration
const storage = multer.memoryStorage();

// Multer upload middleware with file type and size validation
const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB maximum file size
  },
  fileFilter: (req, file, cb) => {
    // Basic validation for PDF mime type or extension
    if (file.mimetype === 'application/pdf' || file.originalname.toLowerCase().endsWith('.pdf')) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files (.pdf) are allowed!'));
    }
  },
});

// Helper wrapper to catch multer file validation errors cleanly
const uploadSinglePdf = (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          status: 'error',
          message: 'File size exceeds maximum limit of 10 MB.',
        });
      }
      return res.status(400).json({
        status: 'error',
        message: `File upload error: ${err.message}`,
      });
    } else if (err) {
      return res.status(400).json({
        status: 'error',
        message: err.message,
      });
    }
    next();
  });
};

// All document routes require JWT authentication
router.use(authenticate);

// Document Endpoints
router.post('/upload', uploadSinglePdf, (req, res) => documentController.upload(req, res));
router.get('/', (req, res) => documentController.getDocuments(req, res));
router.get('/:id', (req, res) => documentController.getDocumentById(req, res));
router.delete('/:id', (req, res) => documentController.deleteDocument(req, res));

export default router;
