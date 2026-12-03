import express from 'express';
import { getDashboardMetrics, getSalesReport } from '../controllers/dashboardController.js';

export const dashboardRouter = express.Router();

dashboardRouter.get('/metrics', getDashboardMetrics);
dashboardRouter.get('/reports', getSalesReport);
