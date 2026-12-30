import express from 'express';
import { authenticateBusiness } from '../middleware/auth.js';
import { requireSuperAdmin } from '../middleware/subscription.js';
import {
  getSubscriptionStatus,
  listAllBusinesses,
  updateBusinessSubscription,
  createCompanyByAdmin,
  updateCompanyByAdmin,
  deleteCompanyByAdmin,
  listCompanyUsers,
  createCompanyUser,
  updateCompanyUser,
  deleteCompanyUser,
  listUserGroups,
  createUserGroup,
  updateUserGroup,
  deleteUserGroup,
} from '../controllers/subscriptionController.js';

export const subscriptionRouter = express.Router();
subscriptionRouter.get('/status', authenticateBusiness, getSubscriptionStatus);

export const adminRouter = express.Router();
adminRouter.use(authenticateBusiness, requireSuperAdmin);
adminRouter.get('/businesses', listAllBusinesses);
adminRouter.post('/businesses', createCompanyByAdmin);
adminRouter.patch('/businesses/:businessId', updateCompanyByAdmin);
adminRouter.delete('/businesses/:businessId', deleteCompanyByAdmin);
adminRouter.patch('/businesses/:businessId/plan', updateBusinessSubscription);

// Company Users
adminRouter.get('/businesses/:businessId/users', listCompanyUsers);
adminRouter.post('/businesses/:businessId/users', createCompanyUser);
adminRouter.patch('/users/:userId', updateCompanyUser);
adminRouter.delete('/users/:userId', deleteCompanyUser);

// User Groups (Screen-level permissions)
adminRouter.get('/user-groups', listUserGroups);
adminRouter.post('/user-groups', createUserGroup);
adminRouter.put('/user-groups/:groupId', updateUserGroup);
adminRouter.delete('/user-groups/:groupId', deleteUserGroup);
