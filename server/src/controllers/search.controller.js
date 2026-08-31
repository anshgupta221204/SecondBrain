import searchService from '../services/search.service.js';

class SearchController {
  /**
   * Controller for POST /api/search
   */
  async search(req, res) {
    try {
      const userId = req.user.userId;
      const { query, limit } = req.body;

      if (!query) {
        return res.status(400).json({
          status: 'error',
          message: 'Query field is required in request body.',
        });
      }

      const limitNumber = limit ? parseInt(limit, 10) : 5;
      const searchResult = await searchService.semanticSearch(userId, query, limitNumber);

      return res.json({
        status: 'success',
        data: searchResult,
      });
    } catch (error) {
      console.error('Search Controller Error:', error);
      const statusCode = error.statusCode || 500;
      return res.status(statusCode).json({
        status: 'error',
        message: error.message || 'An error occurred during semantic search.',
      });
    }
  }
}

export default new SearchController();
