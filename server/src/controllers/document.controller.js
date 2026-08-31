import documentService from '../services/document.service.js';

class DocumentController {
  /**
   * Controller for POST /api/documents/upload
   */
  async upload(req, res) {
    try {
      if (!req.file) {
        return res.status(400).json({
          status: 'error',
          message: 'No PDF file uploaded. Please select a valid PDF file.',
        });
      }

      const userId = req.user.userId;
      const document = await documentService.processAndSaveDocument(userId, req.file);

      return res.status(201).json({
        status: 'success',
        message: 'Document uploaded, extracted, and chunked successfully.',
        document,
      });
    } catch (error) {
      console.error('Document Upload Controller Error:', error);
      const statusCode = error.statusCode || 500;
      return res.status(statusCode).json({
        status: 'error',
        message: error.message || 'Failed to process and upload PDF document.',
      });
    }
  }

  /**
   * Controller for GET /api/documents
   */
  async getDocuments(req, res) {
    try {
      const userId = req.user.userId;
      const documents = await documentService.getUserDocuments(userId);

      return res.json({
        status: 'success',
        documents,
      });
    } catch (error) {
      console.error('Get Documents Controller Error:', error);
      const statusCode = error.statusCode || 500;
      return res.status(statusCode).json({
        status: 'error',
        message: error.message || 'Failed to fetch uploaded documents.',
      });
    }
  }

  /**
   * Controller for GET /api/documents/:id
   */
  async getDocumentById(req, res) {
    try {
      const userId = req.user.userId;
      const documentId = parseInt(req.params.id, 10);

      if (isNaN(documentId)) {
        return res.status(400).json({
          status: 'error',
          message: 'Invalid document ID format.',
        });
      }

      const document = await documentService.getDocumentById(userId, documentId);

      return res.json({
        status: 'success',
        document,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      return res.status(statusCode).json({
        status: 'error',
        message: error.message || 'Failed to retrieve document details.',
      });
    }
  }

  /**
   * Controller for DELETE /api/documents/:id
   */
  async deleteDocument(req, res) {
    try {
      const userId = req.user.userId;
      const documentId = parseInt(req.params.id, 10);

      if (isNaN(documentId)) {
        return res.status(400).json({
          status: 'error',
          message: 'Invalid document ID format.',
        });
      }

      const result = await documentService.deleteDocument(userId, documentId);

      return res.json({
        status: 'success',
        message: result.message,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      return res.status(statusCode).json({
        status: 'error',
        message: error.message || 'Failed to delete document.',
      });
    }
  }
}

export default new DocumentController();
