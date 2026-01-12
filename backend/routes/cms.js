const express = require('express');
const db = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');
const logger = require('../utils/logger');

const router = express.Router();

// All CMS routes require authentication
router.use(authenticate);

// ==================== PROGRAMS ====================

// Get all programs (with filters)
router.get('/programs', async (req, res) => {
    try {
        const { status, language, topic, limit = 50, offset = 0 } = req.query;

        let query = `
      SELECT p.*,
        COALESCE(
          json_agg(DISTINCT jsonb_build_object('id', t.id, 'name', t.name)) 
          FILTER (WHERE t.id IS NOT NULL), '[]'
        ) as topics
      FROM programs p
      LEFT JOIN program_topics pt ON p.id = pt.program_id
      LEFT JOIN topics t ON pt.topic_id = t.id
      WHERE 1=1
    `;
        const params = [];
        let paramCount = 1;

        if (status) {
            query += ` AND p.status = $${paramCount}`;
            params.push(status);
            paramCount++;
        }

        if (language) {
            query += ` AND p.language_primary = $${paramCount}`;
            params.push(language);
            paramCount++;
        }

        if (topic) {
            query += ` AND t.name = $${paramCount}`;
            params.push(topic);
            paramCount++;
        }

        query += ` GROUP BY p.id ORDER BY p.created_at DESC LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
        params.push(parseInt(limit), parseInt(offset));

        const result = await db.query(query, params);

        res.json({
            programs: result.rows,
            pagination: {
                limit: parseInt(limit),
                offset: parseInt(offset),
                total: result.rows.length,
            },
        });
    } catch (error) {
        logger.error('Get programs error', { error: error.message });
        res.status(500).json({
            code: 'INTERNAL_ERROR',
            message: 'Failed to fetch programs',
        });
    }
});

// Get single program
router.get('/programs/:id', async (req, res) => {
    try {
        const { id } = req.params;

        // Get program
        const programResult = await db.query(
            'SELECT * FROM programs WHERE id = $1',
            [id]
        );

        if (programResult.rows.length === 0) {
            return res.status(404).json({
                code: 'NOT_FOUND',
                message: 'Program not found',
            });
        }

        const program = programResult.rows[0];

        // Get topics
        const topicsResult = await db.query(
            `SELECT t.* FROM topics t
       JOIN program_topics pt ON t.id = pt.topic_id
       WHERE pt.program_id = $1`,
            [id]
        );

        // Get assets
        const assetsResult = await db.query(
            'SELECT * FROM program_assets WHERE program_id = $1',
            [id]
        );

        // Get terms with lessons
        const termsResult = await db.query(
            `SELECT t.*, 
        COALESCE(
          json_agg(
            json_build_object(
              'id', l.id,
              'lesson_number', l.lesson_number,
              'title', l.title,
              'status', l.status,
              'content_type', l.content_type,
              'is_paid', l.is_paid,
              'publish_at', l.publish_at,
              'published_at', l.published_at
            ) ORDER BY l.lesson_number
          ) FILTER (WHERE l.id IS NOT NULL), '[]'
        ) as lessons
       FROM terms t
       LEFT JOIN lessons l ON t.id = l.term_id
       WHERE t.program_id = $1
       GROUP BY t.id
       ORDER BY t.term_number`,
            [id]
        );

        res.json({
            ...program,
            topics: topicsResult.rows,
            assets: assetsResult.rows,
            terms: termsResult.rows,
        });
    } catch (error) {
        logger.error('Get program error', { error: error.message });
        res.status(500).json({
            code: 'INTERNAL_ERROR',
            message: 'Failed to fetch program',
        });
    }
});

// Create program
router.post('/programs', authorize('admin', 'editor'), async (req, res) => {
    const client = await db.pool.connect();
    try {
        await client.query('BEGIN');

        const {
            title,
            description,
            language_primary,
            languages_available,
            topics,
        } = req.body;

        // Validation
        if (!title || !language_primary || !languages_available) {
            await client.query('ROLLBACK');
            return res.status(400).json({
                code: 'VALIDATION_ERROR',
                message: 'Title, language_primary, and languages_available are required',
            });
        }

        if (!languages_available.includes(language_primary)) {
            await client.query('ROLLBACK');
            return res.status(400).json({
                code: 'VALIDATION_ERROR',
                message: 'Primary language must be included in available languages',
            });
        }

        // Create program
        const programResult = await client.query(
            `INSERT INTO programs (title, description, language_primary, languages_available)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
            [title, description, language_primary, languages_available]
        );

        const program = programResult.rows[0];

        // Add topics if provided
        if (topics && topics.length > 0) {
            for (const topicName of topics) {
                // Get or create topic
                let topicResult = await client.query(
                    'SELECT id FROM topics WHERE name = $1',
                    [topicName]
                );

                let topicId;
                if (topicResult.rows.length === 0) {
                    const newTopic = await client.query(
                        'INSERT INTO topics (name) VALUES ($1) RETURNING id',
                        [topicName]
                    );
                    topicId = newTopic.rows[0].id;
                } else {
                    topicId = topicResult.rows[0].id;
                }

                // Link topic to program
                await client.query(
                    'INSERT INTO program_topics (program_id, topic_id) VALUES ($1, $2)',
                    [program.id, topicId]
                );
            }
        }

        await client.query('COMMIT');

        logger.info('Program created', { programId: program.id, userId: req.user.id });

        res.status(201).json(program);
    } catch (error) {
        await client.query('ROLLBACK');
        logger.error('Create program error', { error: error.message });
        res.status(500).json({
            code: 'INTERNAL_ERROR',
            message: 'Failed to create program',
        });
    } finally {
        client.release();
    }
});

// Update program
router.put('/programs/:id', authorize('admin', 'editor'), async (req, res) => {
    const client = await db.pool.connect();
    try {
        await client.query('BEGIN');

        const { id } = req.params;
        const {
            title,
            description,
            language_primary,
            languages_available,
            status,
            topics,
        } = req.body;

        // Check if program exists
        const existing = await client.query(
            'SELECT * FROM programs WHERE id = $1',
            [id]
        );

        if (existing.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({
                code: 'NOT_FOUND',
                message: 'Program not found',
            });
        }

        // Validation
        if (language_primary && languages_available && !languages_available.includes(language_primary)) {
            await client.query('ROLLBACK');
            return res.status(400).json({
                code: 'VALIDATION_ERROR',
                message: 'Primary language must be included in available languages',
            });
        }

        // Update program
        const updates = [];
        const values = [];
        let paramCount = 1;

        if (title !== undefined) {
            updates.push(`title = $${paramCount}`);
            values.push(title);
            paramCount++;
        }
        if (description !== undefined) {
            updates.push(`description = $${paramCount}`);
            values.push(description);
            paramCount++;
        }
        if (language_primary !== undefined) {
            updates.push(`language_primary = $${paramCount}`);
            values.push(language_primary);
            paramCount++;
        }
        if (languages_available !== undefined) {
            updates.push(`languages_available = $${paramCount}`);
            values.push(languages_available);
            paramCount++;
        }
        if (status !== undefined) {
            updates.push(`status = $${paramCount}`);
            values.push(status);
            paramCount++;
        }

        if (updates.length > 0) {
            values.push(id);
            const query = `UPDATE programs SET ${updates.join(', ')} WHERE id = $${paramCount} RETURNING *`;
            const result = await client.query(query, values);
            var program = result.rows[0];
        } else {
            program = existing.rows[0];
        }

        // Update topics if provided
        if (topics !== undefined) {
            // Remove existing topics
            await client.query('DELETE FROM program_topics WHERE program_id = $1', [id]);

            // Add new topics
            for (const topicName of topics) {
                let topicResult = await client.query(
                    'SELECT id FROM topics WHERE name = $1',
                    [topicName]
                );

                let topicId;
                if (topicResult.rows.length === 0) {
                    const newTopic = await client.query(
                        'INSERT INTO topics (name) VALUES ($1) RETURNING id',
                        [topicName]
                    );
                    topicId = newTopic.rows[0].id;
                } else {
                    topicId = topicResult.rows[0].id;
                }

                await client.query(
                    'INSERT INTO program_topics (program_id, topic_id) VALUES ($1, $2)',
                    [id, topicId]
                );
            }
        }

        await client.query('COMMIT');

        logger.info('Program updated', { programId: id, userId: req.user.id });

        res.json(program);
    } catch (error) {
        await client.query('ROLLBACK');
        logger.error('Update program error', { error: error.message });
        res.status(500).json({
            code: 'INTERNAL_ERROR',
            message: 'Failed to update program',
        });
    } finally {
        client.release();
    }
});

// Delete program
router.delete('/programs/:id', authorize('admin', 'editor'), async (req, res) => {
    try {
        const { id } = req.params;

        const result = await db.query('DELETE FROM programs WHERE id = $1 RETURNING id', [id]);

        if (result.rows.length === 0) {
            return res.status(404).json({
                code: 'NOT_FOUND',
                message: 'Program not found',
            });
        }

        logger.info('Program deleted', { programId: id, userId: req.user.id });

        res.json({ message: 'Program deleted successfully' });
    } catch (error) {
        logger.error('Delete program error', { error: error.message });
        res.status(500).json({
            code: 'INTERNAL_ERROR',
            message: 'Failed to delete program',
        });
    }
});

// ==================== PROGRAM ASSETS ====================

// Add/Update program asset
router.post('/programs/:id/assets', authorize('admin', 'editor'), async (req, res) => {
    try {
        const { id } = req.params;
        const { language, variant, asset_type, url } = req.body;

        // Validation
        if (!language || !variant || !asset_type || !url) {
            return res.status(400).json({
                code: 'VALIDATION_ERROR',
                message: 'Language, variant, asset_type, and url are required',
            });
        }

        // Upsert asset
        const result = await db.query(
            `INSERT INTO program_assets (program_id, language, variant, asset_type, url)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (program_id, language, variant, asset_type)
       DO UPDATE SET url = $5
       RETURNING *`,
            [id, language, variant, asset_type, url]
        );

        res.status(201).json(result.rows[0]);
    } catch (error) {
        logger.error('Add program asset error', { error: error.message });
        res.status(500).json({
            code: 'INTERNAL_ERROR',
            message: 'Failed to add program asset',
        });
    }
});

// Delete program asset
router.delete('/programs/:programId/assets/:assetId', authorize('admin', 'editor'), async (req, res) => {
    try {
        const { assetId } = req.params;

        const result = await db.query(
            'DELETE FROM program_assets WHERE id = $1 RETURNING id',
            [assetId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                code: 'NOT_FOUND',
                message: 'Asset not found',
            });
        }

        res.json({ message: 'Asset deleted successfully' });
    } catch (error) {
        logger.error('Delete program asset error', { error: error.message });
        res.status(500).json({
            code: 'INTERNAL_ERROR',
            message: 'Failed to delete asset',
        });
    }
});

// ==================== TERMS ====================

// Create term
router.post('/programs/:programId/terms', authorize('admin', 'editor'), async (req, res) => {
    try {
        const { programId } = req.params;
        const { term_number, title } = req.body;

        if (!term_number) {
            return res.status(400).json({
                code: 'VALIDATION_ERROR',
                message: 'Term number is required',
            });
        }

        const result = await db.query(
            `INSERT INTO terms (program_id, term_number, title)
       VALUES ($1, $2, $3)
       RETURNING *`,
            [programId, term_number, title]
        );

        logger.info('Term created', { termId: result.rows[0].id, userId: req.user.id });

        res.status(201).json(result.rows[0]);
    } catch (error) {
        if (error.code === '23505') { // Unique violation
            return res.status(409).json({
                code: 'DUPLICATE_TERM',
                message: 'Term number already exists for this program',
            });
        }
        logger.error('Create term error', { error: error.message });
        res.status(500).json({
            code: 'INTERNAL_ERROR',
            message: 'Failed to create term',
        });
    }
});

// Update term
router.put('/terms/:id', authorize('admin', 'editor'), async (req, res) => {
    try {
        const { id } = req.params;
        const { title } = req.body;

        const result = await db.query(
            'UPDATE terms SET title = $1 WHERE id = $2 RETURNING *',
            [title, id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                code: 'NOT_FOUND',
                message: 'Term not found',
            });
        }

        res.json(result.rows[0]);
    } catch (error) {
        logger.error('Update term error', { error: error.message });
        res.status(500).json({
            code: 'INTERNAL_ERROR',
            message: 'Failed to update term',
        });
    }
});

// Delete term
router.delete('/terms/:id', authorize('admin', 'editor'), async (req, res) => {
    try {
        const { id } = req.params;

        const result = await db.query('DELETE FROM terms WHERE id = $1 RETURNING id', [id]);

        if (result.rows.length === 0) {
            return res.status(404).json({
                code: 'NOT_FOUND',
                message: 'Term not found',
            });
        }

        logger.info('Term deleted', { termId: id, userId: req.user.id });

        res.json({ message: 'Term deleted successfully' });
    } catch (error) {
        logger.error('Delete term error', { error: error.message });
        res.status(500).json({
            code: 'INTERNAL_ERROR',
            message: 'Failed to delete term',
        });
    }
});

module.exports = router;
