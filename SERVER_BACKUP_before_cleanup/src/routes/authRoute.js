import express from 'express';
import {
  callback,
  forgotPassword,
  login,
  me,
  register,
  resetPasswordWithToken,
  xauthLogin,
} from '../controllers/authController.js';
import authenticateToken from '../middleware/auth.middleware.js';

const authRoute = express.Router();

authRoute.post('/auth/login', login);
authRoute.post('/auth/register', register);
authRoute.post('/auth/forgot-password', forgotPassword);
authRoute.post('/auth/reset-password', resetPasswordWithToken);
authRoute.get('/xauth/login', xauthLogin);
authRoute.get('/xauth/callback', callback);
authRoute.get('/auth/me', authenticateToken, me);
authRoute.get('/auth/protected/me', authenticateToken, me);

export default authRoute;

