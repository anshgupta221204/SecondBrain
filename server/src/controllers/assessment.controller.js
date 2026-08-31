import assessmentService from '../services/assessment.service.js';

class AssessmentController {
  /**
   * Controller for POST /api/assessments/generate
   */
  async generate(req, res) {
    try {
      const userId = req.user.userId;
      const { documentId } = req.body;

      const result = await assessmentService.generateAssessment(userId, documentId);

      return res.status(201).json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      console.error('Generate Assessment Error:', error);
      const statusCode = error.statusCode || 500;
      return res.status(statusCode).json({
        status: 'error',
        message: error.message || 'Failed to generate assessment from document.',
      });
    }
  }

  /**
   * Controller for GET /api/assessments/:id/next
   */
  async getNextQuestion(req, res) {
    try {
      const userId = req.user.userId;
      const assessmentId = req.params.id;

      const result = await assessmentService.getNextQuestion(userId, assessmentId);

      return res.json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      return res.status(statusCode).json({
        status: 'error',
        message: error.message || 'Failed to fetch question.',
      });
    }
  }

  /**
   * Controller for POST /api/assessments/:id/answer
   */
  async submitAnswer(req, res) {
    try {
      const userId = req.user.userId;
      const assessmentId = req.params.id;
      const { questionId, userAnswer } = req.body;

      if (!questionId || !userAnswer) {
        return res.status(400).json({
          status: 'error',
          message: 'QuestionId and userAnswer are required.',
        });
      }

      const result = await assessmentService.submitAnswer(userId, assessmentId, questionId, userAnswer);

      return res.json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      console.error('Submit Answer Error:', error);
      const statusCode = error.statusCode || 500;
      return res.status(statusCode).json({
        status: 'error',
        message: error.message || 'Failed to submit and evaluate answer.',
      });
    }
  }

  /**
   * Controller for GET /api/assessments/progress
   */
  async getProgress(req, res) {
    try {
      const userId = req.user.userId;
      const result = await assessmentService.getUserProgress(userId);

      return res.json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      return res.status(statusCode).json({
        status: 'error',
        message: error.message || 'Failed to fetch user progress.',
      });
    }
  }

  /**
   * Controller for GET /api/assessments
   */
  async getAssessments(req, res) {
    try {
      const userId = req.user.userId;
      const result = await assessmentService.getUserAssessments(userId);

      return res.json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      return res.status(statusCode).json({
        status: 'error',
        message: error.message || 'Failed to fetch assessments history.',
      });
    }
  }
}

export default new AssessmentController();
