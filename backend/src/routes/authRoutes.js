import express from 'express';
import { register, login, getProfile, updateProfile, getTenantByDomain } from '../controllers/authController.js';
import { authenticateBusiness } from '../middleware/auth.js';

export const authRouter = express.Router();

// Public routes
authRouter.post('/register', register);
authRouter.post('/login', login);
authRouter.get('/tenant/:domainName', getTenantByDomain);

// Protected routes
authRouter.get('/me', authenticateBusiness, getProfile);
authRouter.put('/me', authenticateBusiness, updateProfile);
