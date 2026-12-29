import express from 'express';
import { authRouter } from './authRoutes.js';
import { productRouter } from './productRoutes.js';
import { customerRouter } from './customerRoutes.js';
import { invoiceRouter } from './invoiceRoutes.js';
import { inventoryRouter } from './inventoryRoutes.js';
import { dashboardRouter } from './dashboardRoutes.js';
import { syncRouter } from './syncRoutes.js';
import { subscriptionRouter, adminRouter } from './subscriptionRoutes.js';
import { authenticateBusiness } from '../middleware/auth.js';
import { requireActiveSubscription } from '../middleware/subscription.js';

export const apiRouter = express.Router();

// Public & Account routes (always accessible even if subscription expired)
apiRouter.use('/auth', authRouter);
apiRouter.use('/subscription', subscriptionRouter);
apiRouter.use('/admin', adminRouter);

// Protected multi-tenant routes (require active trial or paid subscription)
apiRouter.use('/products', authenticateBusiness, requireActiveSubscription, productRouter);
apiRouter.use('/customers', authenticateBusiness, requireActiveSubscription, customerRouter);
apiRouter.use('/invoices', authenticateBusiness, requireActiveSubscription, invoiceRouter);
apiRouter.use('/inventory', authenticateBusiness, requireActiveSubscription, inventoryRouter);
apiRouter.use('/dashboard', authenticateBusiness, requireActiveSubscription, dashboardRouter);
apiRouter.use('/sync', authenticateBusiness, requireActiveSubscription, syncRouter);
