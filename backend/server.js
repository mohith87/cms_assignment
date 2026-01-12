const express = require('express');
const path = require('path');
const cors = require('cors');
require('dotenv').config();

const db = require('./config/database');
const logger = require('./utils/logger');

const authRoutes = require('./routes/auth');
const cmsRoutes = require('./routes/cms');
const lessonsRoutes = require('./routes/lessons');
const catalogRoutes = require('./routes/catalog');
const supportRoutes = require('./routes/support');
const uploadsRoutes = require('./routes/uploads');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    credentials: true,
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve uploaded files from the uploads directory (local fallback)
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// Request logging
app.use((req, res, next) => {
    const requestId = `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    req.requestId = requestId;

    logger.info('Incoming request', {
        requestId,
        method: req.method,
        path: req.path,
        ip: req.ip,
    });

    next();
});

// Health check
app.get('/health', async (req, res) => {
    try {
        // Check database connectivity
        await db.query('SELECT 1');

        res.json({
            status: 'OK',
            timestamp: new Date().toISOString(),
            database: 'connected',
            uptime: process.uptime(),
        });
    } catch (error) {
        logger.error('Health check failed', { error: error.message });
        res.status(503).json({
            status: 'ERROR',
            timestamp: new Date().toISOString(),
            database: 'disconnected',
            error: error.message,
        });
    }
});

// Lightweight ping for quick connectivity checks (no DB access)
app.get('/ping', (req, res) => {
    res.json({ status: 'pong', timestamp: new Date().toISOString() });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/cms', cmsRoutes);
app.use('/api/cms', lessonsRoutes);
app.use('/api/catalog', catalogRoutes);
app.use('/api/support', supportRoutes);
app.use('/api/uploads', uploadsRoutes);

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        code: 'NOT_FOUND',
        message: 'Endpoint not found',
    });
});

// Error handler
app.use((err, req, res, next) => {
    logger.error('Unhandled error', {
        requestId: req.requestId,
        error: err.message,
        stack: err.stack,
    });

    res.status(500).json({
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred',
        requestId: req.requestId,
    });
});

// Start server
app.listen(PORT, () => {
    logger.info(`🚀 CMS API Server running on port ${PORT}`);
    logger.info(`📊 Health check: http://localhost:${PORT}/health`);
    logger.info(`🔐 Auth API: http://localhost:${PORT}/api/auth`);
    logger.info(`⚙️  CMS API: http://localhost:${PORT}/api/cms`);
    logger.info(`📖 Catalog API: http://localhost:${PORT}/api/catalog`);
    logger.info(`📁 Uploads: http://localhost:${PORT}/api/uploads`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
    logger.info('SIGTERM received, shutting down gracefully');
    process.exit(0);
});

process.on('SIGINT', () => {
    logger.info('SIGINT received, shutting down gracefully');
    process.exit(0);
});
