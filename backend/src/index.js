import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import { seedDefaults } from './config/seed.js';
import { apiRouter } from './routes/index.js';
import { errorHandler } from './middleware/errorHandler.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

const defaultOrigins = [
  'https://billing-sysytem-gvyy.vercel.app',
  'http://localhost:5173',
  'http://localhost:4173',
];
const envOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const allowedOrigins = new Set([...defaultOrigins, ...envOrigins]);

// Security & CORS Middleware
app.set('trust proxy', 1);
app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      // Allow requests with no origin (mobile apps, Electron, curl) or whitelisted web origins
      if (!origin || allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`), false);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

// Rate Limiters
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again in 15 minutes.' },
});

const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 240,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down.' },
});

app.use('/api/v1/auth/login', authLimiter);
app.use('/api/v1/auth/register', authLimiter);
app.use('/api/v1', apiLimiter);

// Health Check Endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ONLINE',
    service: 'VND Tech Billing REST API & Cloud Sync Engine',
    database: mongoose.connection.readyState === 1 ? 'CONNECTED' : 'DISCONNECTED / STANDBY',
    timestamp: new Date().toISOString(),
  });
});

// Central API Router (v1)
app.use('/api/v1', apiRouter);

// Global Error Handler
app.use(errorHandler);

// Connect to Database, Seed Defaults, and Start Server
connectDB().then(async () => {
  await seedDefaults();
  app.listen(PORT, () => {
    console.log(`[Backend Server] VND Tech Billing API running on port ${PORT}`);
    console.log(`[Backend Server] Health check: http://localhost:${PORT}/api/health`);
  });
});
