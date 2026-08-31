import tutorService from '../services/tutor.service.js';

class TutorController {
  /**
   * Controller for POST /api/tutor/start
   */
  async start(req, res) {
    try {
      const userId = req.user.userId;
      const { topic } = req.body;

      if (!topic) {
        return res.status(400).json({
          status: 'error',
          message: 'Topic field is required in request body.',
        });
      }

      const session = await tutorService.startSession(userId, topic);

      return res.status(201).json({
        status: 'success',
        data: session,
      });
    } catch (error) {
      console.error('Start Tutor Controller Error:', error);
      const statusCode = error.statusCode || 500;
      return res.status(statusCode).json({
        status: 'error',
        message: error.message || 'Failed to start AI Tutor session.',
      });
    }
  }

  /**
   * Controller for POST /api/tutor/:id/chat
   */
  async chat(req, res) {
    try {
      const userId = req.user.userId;
      const sessionId = req.params.id;
      const { message } = req.body;

      if (!message) {
        return res.status(400).json({
          status: 'error',
          message: 'Message / question field is required.',
        });
      }

      const result = await tutorService.askFollowUp(userId, sessionId, message);

      return res.json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      console.error('Tutor Chat Controller Error:', error);
      const statusCode = error.statusCode || 500;
      return res.status(statusCode).json({
        status: 'error',
        message: error.message || 'Failed to process follow-up question.',
      });
    }
  }

  /**
   * Controller for POST /api/tutor/:id/practice
   */
  async practice(req, res) {
    try {
      const userId = req.user.userId;
      const sessionId = req.params.id;
      const { questionId, userAnswer } = req.body;

      if (!questionId || !userAnswer) {
        return res.status(400).json({
          status: 'error',
          message: 'QuestionId and userAnswer are required.',
        });
      }

      const result = await tutorService.submitPracticeAnswer(userId, sessionId, questionId, userAnswer);

      return res.json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      console.error('Submit Practice Controller Error:', error);
      const statusCode = error.statusCode || 500;
      return res.status(statusCode).json({
        status: 'error',
        message: error.message || 'Failed to submit and evaluate practice answer.',
      });
    }
  }

  /**
   * Controller for GET /api/tutor/:id
   */
  async getSession(req, res) {
    try {
      const userId = req.user.userId;
      const sessionId = req.params.id;

      const session = await tutorService.getSession(userId, sessionId);

      return res.json({
        status: 'success',
        data: session,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      return res.status(statusCode).json({
        status: 'error',
        message: error.message || 'Failed to retrieve tutor session.',
      });
    }
  }

  /**
   * Controller for GET /api/tutor/sessions
   */
  async getSessions(req, res) {
    try {
      const userId = req.user.userId;
      const sessions = await tutorService.getUserSessions(userId);

      return res.json({
        status: 'success',
        data: sessions,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      return res.status(statusCode).json({
        status: 'error',
        message: error.message || 'Failed to fetch tutor sessions history.',
      });
    }
  }
}

export default new TutorController();
