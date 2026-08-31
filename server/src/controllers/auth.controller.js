import authService from '../services/auth.service.js';

class AuthController {
  /**
   * Controller for POST /api/auth/register
   */
  async register(req, res) {
    try {
      const result = await authService.registerUser(req.body);
      return res.status(201).json({
        status: 'success',
        message: 'User registered successfully.',
        user: result.user,
        token: result.token,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      return res.status(statusCode).json({
        status: 'error',
        message: error.message || 'An error occurred during registration.',
      });
    }
  }

  /**
   * Controller for POST /api/auth/login
   */
  async login(req, res) {
    try {
      const result = await authService.loginUser(req.body);
      return res.json({
        status: 'success',
        message: 'Logged in successfully.',
        user: result.user,
        token: result.token,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      return res.status(statusCode).json({
        status: 'error',
        message: error.message || 'An error occurred during login.',
      });
    }
  }

  /**
   * Controller for POST /api/auth/logout
   */
  logout(req, res) {
    return res.json({
      status: 'success',
      message: 'Logged out successfully.',
    });
  }

  /**
   * Controller for GET /api/auth/me
   */
  async getMe(req, res) {
    try {
      const user = await authService.getUserProfile(req.user.userId);
      return res.json({
        status: 'success',
        user,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      return res.status(statusCode).json({
        status: 'error',
        message: error.message || 'Failed to retrieve profile information.',
      });
    }
  }
}

export default new AuthController();
