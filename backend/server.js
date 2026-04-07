/**
 * server.js
 * ─────────────────────────────────────────────────────────────
 * Main entry point for the CrowdSync AI Backend.
 * 
 * Architecture:
 *  ┌──────────────────────────────────────────────┐
 *  │  Express HTTP Server (REST API)              │
 *  │    ├─ GET  /api/zones                        │
 *  │    ├─ GET  /api/alerts                       │
 *  │    └─ POST /api/zones/route (Dijkstra)       │
 *  │                                              │
 *  │  Socket.IO WebSocket Server                  │
 *  │    ├─ Emits: crowdUpdate (every 2.5s)        │
 *  │    ├─ Emits: alert (on threshold breach)     │
 *  │    ├─ Emits: predictions (every 12.5s)       │
 *  │    └─ Listens: requestRoute, acknowledgeAlert│
 *  └──────────────────────────────────────────────┘
 * ─────────────────────────────────────────────────────────────
 */

require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');

// ── Route imports ───────────────────────────────────────────
const zoneRoutes  = require('./routes/zones');
const alertRoutes = require('./routes/alerts');

// ── Socket handler ──────────────────────────────────────────
const { initSocket, stopSocket } = require('./sockets/crowdSocket');

// ── App setup ───────────────────────────────────────────────
const app = express();
const server = http.createServer(app);

// Socket.IO with CORS for the Vite dev server
const io = new Server(server, {
  cors: {
    origin: ['http://localhost:5173', 'http://localhost:3000'],
    methods: ['GET', 'POST'],
    credentials: true,
  },
  transports: ['websocket', 'polling'],
});

// ── Middleware ──────────────────────────────────────────────
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:3000'],
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Make io accessible to route controllers (for manual alert broadcasting)
app.set('io', io);

// ── Request logger (dev) ────────────────────────────────────
if (process.env.NODE_ENV === 'development') {
  app.use((req, _res, next) => {
    console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${req.url}`);
    next();
  });
}

// ── REST API Routes ─────────────────────────────────────────
app.use('/api/zones',  zoneRoutes);
app.use('/api/alerts', alertRoutes);

// ── Health check endpoint ─────────────────────────────────-
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'CrowdSync AI Backend',
    version: '1.0.0',
    mongodb: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  });
});

// ── Root endpoint ────────────────────────────────────────────
app.get('/', (_req, res) => {
  res.json({
    message: '🏟️ CrowdSync AI Backend is running!',
    docs: {
      zones: 'GET /api/zones',
      alerts: 'GET /api/alerts',
      route: 'POST /api/zones/route { from, to }',
      predictions: 'GET /api/zones/predictions',
      health: 'GET /health',
    },
  });
});

// ── 404 handler ───────────────────────────────────────────-
app.use((_req, res) => {
  res.status(404).json({ success: false, error: 'Route not found' });
});

// ── Error handler ─────────────────────────────────────────-
app.use((err, _req, res, _next) => {
  console.error('❌ Server error:', err.message);
  res.status(500).json({ success: false, error: err.message });
});

// ── MongoDB connection ────────────────────────────────────-
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/crowdsync';
const PORT = process.env.PORT || 3001;

console.log('🔗 Connecting to MongoDB...');
mongoose
  .connect(MONGODB_URI, {
    serverSelectionTimeoutMS: 3000,
    connectTimeoutMS: 3000,
  })
  .then(async () => {
    console.log('✅ MongoDB connected:', MONGODB_URI);

    // Start Socket.IO simulation loop
    await initSocket(io);

    // Start HTTP server
    server.listen(PORT, () => {
      console.log(`\n🚀 CrowdSync Server running on port ${PORT}`);
      console.log(`📡 WebSocket ready on ws://localhost:${PORT}`);
      console.log(`🌐 REST API: http://localhost:${PORT}/api/zones\n`);
    });
  })
  .catch(err => {
    console.error('❌ MongoDB connection failed:', err.message);
    console.log('\n⚠️  Running without MongoDB — data will not be persisted.');
    console.log('   Install MongoDB locally or set MONGODB_URI in .env\n');

    // Start anyway for the demo (simulation works without DB)
    initSocket(io);
    server.listen(PORT, () => {
      console.log(`🚀 CrowdSync Server (no-DB mode) running on port ${PORT}`);
    });
  });

// ── Graceful shutdown ───────────────────────────────────────
process.on('SIGTERM', () => {
  console.log('SIGTERM received. Shutting down...');
  stopSocket();
  server.close(() => {
    mongoose.connection.close();
    process.exit(0);
  });
});
