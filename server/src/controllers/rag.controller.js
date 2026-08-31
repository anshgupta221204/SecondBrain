import ragService from '../services/rag.service.js';

class RAGController {
  /**
   * Controller for POST /api/chat
   */
  async ask(req, res) {
    try {
      const userId = req.user.userId;
      const { message } = req.body;

      if (!message) {
        return res.status(400).json({
          status: 'error',
          message: 'Message / question field is required in request body.',
        });
      }

      const ragResult = await ragService.generateRAGResponse(userId, message);

      return res.json({
        status: 'success',
        data: ragResult,
      });
    } catch (error) {
      console.error('RAG Controller Error:', error);
      const statusCode = error.statusCode || 500;
      return res.status(statusCode).json({
        status: 'error',
        message: error.message || 'An error occurred while generating AI response.',
      });
    }
  }
}

export default new RAGController();
