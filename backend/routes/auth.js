const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../config/database');
const { generateToken } = require('../middleware/auth');
const logger = require('../utils/logger');

const router = express.Router();

// Register
router.post('/register', async (req, res) => {
    try {
        const { email, password, full_name, role } = req.body;

        // Validation
        if (!email || !password || !full_name) {
            return res.status(400).json({
                code: 'VALIDATION_ERROR',
                message: 'Email, password, and full name are required',
            });
        }

        // Check if user exists
        const existingUser = await db.query(
            'SELECT id FROM users WHERE email = $1',
            [email]
        );

        if (existingUser.rows.length > 0) {
            return res.status(409).json({
                code: 'USER_EXISTS',
                message: 'User with this email already exists',
            });
        }

        // Hash password
        const passwordHash = await bcrypt.hash(password, 10);

        // Create user
        const result = await db.query(
            `INSERT INTO users (email, password_hash, full_name, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, email, full_name, role, created_at`,
            [email, passwordHash, full_name, role || 'viewer']
        );

        const user = result.rows[0];
        const token = generateToken(user);

        logger.info('User registered', { userId: user.id, email: user.email });

        res.status(201).json({
            user: {
                id: user.id,
                email: user.email,
                full_name: user.full_name,
                role: user.role,
            },
            token,
        });
    } catch (error) {
        logger.error('Registration error', { error: error.message });
        res.status(500).json({
            code: 'INTERNAL_ERROR',
            message: 'Registration failed',
        });
    }
});

// Login
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        // Validation
        if (!email || !password) {
            return res.status(400).json({
                code: 'VALIDATION_ERROR',
                message: 'Email and password are required',
            });
        }

        // Find user
        const result = await db.query(
            'SELECT * FROM users WHERE email = $1',
            [email]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                code: 'INVALID_CREDENTIALS',
                message: 'Invalid email or password',
            });
        }

        const user = result.rows[0];

        // Verify password
        const isValid = await bcrypt.compare(password, user.password_hash);

        if (!isValid) {
            return res.status(401).json({
                code: 'INVALID_CREDENTIALS',
                message: 'Invalid email or password',
            });
        }

        const token = generateToken(user);

        logger.info('User logged in', { userId: user.id, email: user.email });

        res.json({
            user: {
                id: user.id,
                email: user.email,
                full_name: user.full_name,
                role: user.role,
            },
            token,
        });
    } catch (error) {
        logger.error('Login error', { error: error.message });
        res.status(500).json({
            code: 'INTERNAL_ERROR',
            message: 'Login failed',
        });
    }
});

// Get current user (requires authentication)
const { authenticate } = require('../middleware/auth');

router.get('/me', authenticate, async (req, res) => {
    try {
        const result = await db.query(
            'SELECT id, email, full_name, role, created_at FROM users WHERE id = $1',
            [req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                code: 'USER_NOT_FOUND',
                message: 'User not found',
            });
        }

        res.json({ user: result.rows[0] });
    } catch (error) {
        logger.error('Get user error', { error: error.message });
        res.status(500).json({
            code: 'INTERNAL_ERROR',
            message: 'Failed to get user',
        });
    }
});

module.exports = router;
