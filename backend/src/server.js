import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import dotenv from 'dotenv';

import { initDatabase } from './database/db.js';
import { seedData } from './seed.js';
import { initializeSocket } from './socket/index.js';
import { initWebPush } from './services/pushService.js';

import authRouter from './routes/auth.js';
import devicesRouter from './routes/devices.js';
import incidentsRouter from './routes/incidents.js';
import recordingsRouter from './routes/recordings.js';
import usersRouter from './routes/users.js';
import campusRouter from './routes/campus.js';
import pushRouter from './routes/push.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);

// Initialize Socket.IO
const io = initializeSocket(server);

// Middleware (including Private Network Access header for HTTPS -> localhost preflights)
app.use((req, res, next) => {
  if (req.headers['access-control-request-private-network']) {
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
  }
  next();
});

app.use(cors({
  origin: true,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-device-id', 'x-device-api-key']
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static recordings and files
const uploadsPath = path.resolve(__dirname, '../uploads');
app.use('/uploads', express.static(uploadsPath));

// API Routes
app.use('/api/auth', authRouter);
app.use('/api/devices', devicesRouter);
app.use('/api/incidents', incidentsRouter);
app.use('/api/recordings', recordingsRouter);
app.use('/api/users', usersRouter);
app.use('/api/campus', campusRouter);
app.use('/api/push', pushRouter);

// Health Check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ONLINE',
    service: 'CampusShield Smart Emergency Response Backend',
    version: '2.4.0',
    timestamp: new Date().toISOString()
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('[Error Handler]', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error occurred.'
  });
});

// Start Server
const PORT = process.env.PORT || 5000;

async function bootstrap() {
  try {
    await initDatabase();
    await initWebPush();
    await seedData();

    server.listen(PORT, '0.0.0.0', () => {
      console.log('===========================================================');
      console.log(`🛡️  CAMPUSSHIELD EMERGENCY RESPONSE SERVER`);
      console.log(`📡 Listening on: http://0.0.0.0:${PORT} (All network interfaces)`);
      console.log(`⚡ WebSocket Engine: Socket.IO initialized`);
      console.log(`👥 Pre-seeded Demo Accounts:`);
      console.log(`   - Administrator:  admin@campus.edu    / Admin@123`);
      console.log(`   - Campus Security: security@campus.edu / Security@123`);
      console.log(`   - Student/Faculty: student@campus.edu  / Campus@123`);
      console.log('===========================================================');
    });
  } catch (err) {
    console.error('Fatal initialization error:', err);
    process.exit(1);
  }
}

bootstrap();
