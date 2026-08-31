import gapService from '../services/gap.service.js';

class GapController {
  /**
   * Controller for POST /api/gaps/analyze
   */
  async analyze(req, res) {
    try {
      const userId = req.user.userId;
      const { goalText } = req.body;

      if (!goalText) {
        return res.status(400).json({
          status: 'error',
          message: 'GoalText is required in request body.',
        });
      }

      const result = await gapService.analyzeGoalGaps(userId, goalText);

      return res.status(201).json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      console.error('Gap Analysis Controller Error:', error);
      const statusCode = error.statusCode || 500;
      return res.status(statusCode).json({
        status: 'error',
        message: error.message || 'Failed to perform knowledge gap analysis.',
      });
    }
  }

  /**
   * Controller for GET /api/gaps/history
   */
  async getHistory(req, res) {
    try {
      const userId = req.user.userId;
      const history = await gapService.getUserGoalHistory(userId);

      return res.json({
        status: 'success',
        data: history,
      });
    } catch (error) {
      console.error('Gap History Controller Error:', error);
      const statusCode = error.statusCode || 500;
      return res.status(statusCode).json({
        status: 'error',
        message: error.message || 'Failed to fetch learning goal history.',
      });
    }
  }
}

export default new GapController();
