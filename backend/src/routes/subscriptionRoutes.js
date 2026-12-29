import express from 'express';
import { authenticateBusiness } from '../middleware/auth.js';
import { requireSuperAdmin } from '../middleware/subscription.js';
import {
  getSubscriptionStatus,
  listAllBusinesses,
  updateBusinessSubscription,
} from '../controllers/subscriptionController.js';

export const subscriptionRouter = express.Router();
subscriptionRouter.get('/status', authenticateBusiness, getSubscriptionStatus);

export const adminRouter = express.Router();
adminRouter.use(authenticateBusiness, requireSuperAdmin);
adminRouter.get('/businesses', listAllBusinesses);
adminRouter.patch('/businesses/:businessId/plan', updateBusinessSubscription);
