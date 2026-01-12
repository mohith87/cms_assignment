const express = require('express');
const db = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');
const logger = require('../utils/logger');

const router = express.Router();

// All lesson routes require authentication
router.use(authenticate);

// ==================== LESSONS ====================

// Get lesson
router.get('/lessons/:id', async (req, res) => {
    try {
        const { id } = req.params;

        const lessonResult = await db.query(
            'SELECT * FROM lessons WHERE id = $1',
            [id]
        );

        if (lessonResult.rows.length === 0) {
            return res.status(404).json({
                code: 'NOT_FOUND',
                message: 'Lesson not found',
            });
        }

        const lesson = lessonResult.rows[0];

        // Get assets
        const assetsResult = await db.query(
            'SELECT * FROM lesson_assets WHERE lesson_id = $1',
            [id]
        );

        res.json({
            ...lesson,
            assets: assetsResult.rows,
        });
    } catch (error) {
        logger.error('Get lesson error', { error: error.message });
        res.status(500).json({
            code: 'INTERNAL_ERROR',
            message: 'Failed to fetch lesson',
        });
    }
});

// Create lesson
router.post('/terms/:termId/lessons', authorize('admin', 'editor'), async (req, res) => {
    const client = await db.pool.connect();
    try {
        await client.query('BEGIN');

        const { termId } = req.params;
        const {
            lesson_number,
            title,
            content_type,
            duration_ms,
            is_paid,
            content_language_primary,
            content_languages_available,
            content_urls_by_language,
            subtitle_languages,
            subtitle_urls_by_language,
        } = req.body;

        // Validation
        if (!lesson_number || !title || !content_type || !content_language_primary || !content_languages_available || !content_urls_by_language) {
            await client.query('ROLLBACK');
            return res.status(400).json({
                code: 'VALIDATION_ERROR',
                message: 'Required fields: lesson_number, title, content_type, content_language_primary, content_languages_available, content_urls_by_language',
            });
        }

        if (content_type === 'video' && !duration_ms) {
            await client.query('ROLLBACK');
            return res.status(400).json({
                code: 'VALIDATION_ERROR',
                message: 'duration_ms is required for video content',
            });
        }

        if (!content_languages_available.includes(content_language_primary)) {
            await client.query('ROLLBACK');
            return res.status(400).json({
                code: 'VALIDATION_ERROR',
                message: 'Primary content language must be included in available languages',
            });
        }

        if (!content_urls_by_language[content_language_primary]) {
            await client.query('ROLLBACK');
            return res.status(400).json({
                code: 'VALIDATION_ERROR',
                message: 'Content URL for primary language is required',
            });
        }

        // Create lesson
        const result = await client.query(
            `INSERT INTO lessons (
        term_id, lesson_number, title, content_type, duration_ms, is_paid,
        content_language_primary, content_languages_available, content_urls_by_language,
        subtitle_languages, subtitle_urls_by_language
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *`,
            [
                termId, lesson_number, title, content_type, duration_ms, is_paid || false,
                content_language_primary, content_languages_available, JSON.stringify(content_urls_by_language),
                subtitle_languages, subtitle_urls_by_language ? JSON.stringify(subtitle_urls_by_language) : null,
            ]
        );

        await client.query('COMMIT');

        const lesson = result.rows[0];

        logger.info('Lesson created', { lessonId: lesson.id, userId: req.user.id });

        res.status(201).json(lesson);
    } catch (error) {
        await client.query('ROLLBACK');
        if (error.code === '23505') {
            return res.status(409).json({
                code: 'DUPLICATE_LESSON',
                message: 'Lesson number already exists for this term',
            });
        }
        logger.error('Create lesson error', { error: error.message });
        res.status(500).json({
            code: 'INTERNAL_ERROR',
            message: 'Failed to create lesson',
            details: error.message,
        });
    } finally {
        client.release();
    }
});

// Update lesson
router.put('/lessons/:id', authorize('admin', 'editor'), async (req, res) => {
    const client = await db.pool.connect();
    try {
        await client.query('BEGIN');

        const { id } = req.params;
        const updates = [];
        const values = [];
        let paramCount = 1;

        const allowedFields = [
            'title', 'content_type', 'duration_ms', 'is_paid',
            'content_language_primary', 'content_languages_available', 'content_urls_by_language',
            'subtitle_languages', 'subtitle_urls_by_language',
        ];

        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                if (field === 'content_urls_by_language' || field === 'subtitle_urls_by_language') {
                    updates.push(`${field} = $${paramCount}`);
                    values.push(JSON.stringify(req.body[field]));
                } else {
                    updates.push(`${field} = $${paramCount}`);
                    values.push(req.body[field]);
                }
                paramCount++;
            }
        }

        if (updates.length === 0) {
            await client.query('ROLLBACK');
            return res.status(400).json({
                code: 'VALIDATION_ERROR',
                message: 'No fields to update',
            });
        }

        values.push(id);
        const query = `UPDATE lessons SET ${updates.join(', ')} WHERE id = $${paramCount} RETURNING *`;
        const result = await client.query(query, values);

        if (result.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({
                code: 'NOT_FOUND',
                message: 'Lesson not found',
            });
        }

        await client.query('COMMIT');

        logger.info('Lesson updated', { lessonId: id, userId: req.user.id });

        res.json(result.rows[0]);
    } catch (error) {
        await client.query('ROLLBACK');
        logger.error('Update lesson error', { error: error.message });
        res.status(500).json({
            code: 'INTERNAL_ERROR',
            message: 'Failed to update lesson',
        });
    } finally {
        client.release();
    }
});

// Delete lesson
router.delete('/lessons/:id', authorize('admin', 'editor'), async (req, res) => {
    try {
        const { id } = req.params;

        const result = await db.query('DELETE FROM lessons WHERE id = $1 RETURNING id', [id]);

        if (result.rows.length === 0) {
            return res.status(404).json({
                code: 'NOT_FOUND',
                message: 'Lesson not found',
            });
        }

        logger.info('Lesson deleted', { lessonId: id, userId: req.user.id });

        res.json({ message: 'Lesson deleted successfully' });
    } catch (error) {
        logger.error('Delete lesson error', { error: error.message });
        res.status(500).json({
            code: 'INTERNAL_ERROR',
            message: 'Failed to delete lesson',
        });
    }
});

// ==================== LESSON PUBLISHING ====================

// Publish lesson now
router.post('/lessons/:id/publish', authorize('admin', 'editor'), async (req, res) => {
    const client = await db.pool.connect();
    try {
        await client.query('BEGIN');

        const { id } = req.params;

        // Validate lesson has required assets
        const lessonResult = await client.query(
            'SELECT * FROM lessons WHERE id = $1',
            [id]
        );

        if (lessonResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({
                code: 'NOT_FOUND',
                message: 'Lesson not found',
            });
        }

        const lesson = lessonResult.rows[0];

        // Check required thumbnails
        const assetsResult = await client.query(
            `SELECT * FROM lesson_assets 
       WHERE lesson_id = $1 AND language = $2 AND asset_type = 'thumbnail'`,
            [id, lesson.content_language_primary]
        );

        const hasPortrait = assetsResult.rows.some(a => a.variant === 'portrait');
        const hasLandscape = assetsResult.rows.some(a => a.variant === 'landscape');

        if (!hasPortrait || !hasLandscape) {
            await client.query('ROLLBACK');
            return res.status(400).json({
                code: 'VALIDATION_ERROR',
                message: 'Lesson must have portrait and landscape thumbnails for primary language before publishing',
            });
        }

        // Publish lesson
        const result = await client.query(
            `UPDATE lessons 
       SET status = 'published', published_at = CURRENT_TIMESTAMP, publish_at = NULL
       WHERE id = $1
       RETURNING *`,
            [id]
        );

        const publishedLesson = result.rows[0];

        // Auto-publish program if needed
        await autoPublishProgram(client, publishedLesson.term_id);

        await client.query('COMMIT');

        logger.info('Lesson published', { lessonId: id, userId: req.user.id });

        res.json(publishedLesson);
    } catch (error) {
        await client.query('ROLLBACK');
        logger.error('Publish lesson error', { error: error.message });
        res.status(500).json({
            code: 'INTERNAL_ERROR',
            message: 'Failed to publish lesson',
        });
    } finally {
        client.release();
    }
});

// Schedule lesson
router.post('/lessons/:id/schedule', authorize('admin', 'editor'), async (req, res) => {
    const client = await db.pool.connect();
    try {
        await client.query('BEGIN');

        const { id } = req.params;
        const { publish_at } = req.body;

        if (!publish_at) {
            await client.query('ROLLBACK');
            return res.status(400).json({
                code: 'VALIDATION_ERROR',
                message: 'publish_at is required',
            });
        }

        // Validate lesson has required assets
        const lessonResult = await client.query(
            'SELECT * FROM lessons WHERE id = $1',
            [id]
        );

        if (lessonResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({
                code: 'NOT_FOUND',
                message: 'Lesson not found',
            });
        }

        const lesson = lessonResult.rows[0];

        // Check required thumbnails
        const assetsResult = await client.query(
            `SELECT * FROM lesson_assets 
       WHERE lesson_id = $1 AND language = $2 AND asset_type = 'thumbnail'`,
            [id, lesson.content_language_primary]
        );

        const hasPortrait = assetsResult.rows.some(a => a.variant === 'portrait');
        const hasLandscape = assetsResult.rows.some(a => a.variant === 'landscape');

        if (!hasPortrait || !hasLandscape) {
            await client.query('ROLLBACK');
            return res.status(400).json({
                code: 'VALIDATION_ERROR',
                message: 'Lesson must have portrait and landscape thumbnails for primary language before scheduling',
            });
        }

        // Schedule lesson
        const result = await client.query(
            `UPDATE lessons 
       SET status = 'scheduled', publish_at = $1
       WHERE id = $2
       RETURNING *`,
            [publish_at, id]
        );

        await client.query('COMMIT');

        logger.info('Lesson scheduled', { lessonId: id, publishAt: publish_at, userId: req.user.id });

        res.json(result.rows[0]);
    } catch (error) {
        await client.query('ROLLBACK');
        logger.error('Schedule lesson error', { error: error.message });
        res.status(500).json({
            code: 'INTERNAL_ERROR',
            message: 'Failed to schedule lesson',
        });
    } finally {
        client.release();
    }
});

// Archive lesson
router.post('/lessons/:id/archive', authorize('admin', 'editor'), async (req, res) => {
    try {
        const { id } = req.params;

        const result = await db.query(
            `UPDATE lessons SET status = 'archived' WHERE id = $1 RETURNING *`,
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                code: 'NOT_FOUND',
                message: 'Lesson not found',
            });
        }

        logger.info('Lesson archived', { lessonId: id, userId: req.user.id });

        res.json(result.rows[0]);
    } catch (error) {
        logger.error('Archive lesson error', { error: error.message });
        res.status(500).json({
            code: 'INTERNAL_ERROR',
            message: 'Failed to archive lesson',
        });
    }
});

// ==================== LESSON ASSETS ====================

// Add/Update lesson asset
router.post('/lessons/:id/assets', authorize('admin', 'editor'), async (req, res) => {
    try {
        const { id } = req.params;
        const { language, variant, asset_type, url } = req.body;

        if (!language || !variant || !asset_type || !url) {
            return res.status(400).json({
                code: 'VALIDATION_ERROR',
                message: 'Language, variant, asset_type, and url are required',
            });
        }

        const result = await db.query(
            `INSERT INTO lesson_assets (lesson_id, language, variant, asset_type, url)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (lesson_id, language, variant, asset_type)
       DO UPDATE SET url = $5
       RETURNING *`,
            [id, language, variant, asset_type, url]
        );

        res.status(201).json(result.rows[0]);
    } catch (error) {
        logger.error('Add lesson asset error', { error: error.message });
        res.status(500).json({
            code: 'INTERNAL_ERROR',
            message: 'Failed to add lesson asset',
        });
    }
});

// Delete lesson asset
router.delete('/lessons/:lessonId/assets/:assetId', authorize('admin', 'editor'), async (req, res) => {
    try {
        const { assetId } = req.params;

        const result = await db.query(
            'DELETE FROM lesson_assets WHERE id = $1 RETURNING id',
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
        logger.error('Delete lesson asset error', { error: error.message });
        res.status(500).json({
            code: 'INTERNAL_ERROR',
            message: 'Failed to delete asset',
        });
    }
});

// ==================== HELPER FUNCTIONS ====================

async function autoPublishProgram(client, termId) {
    // Get program from term
    const termResult = await client.query(
        'SELECT program_id FROM terms WHERE id = $1',
        [termId]
    );

    if (termResult.rows.length === 0) return;

    const programId = termResult.rows[0].program_id;

    // Check if program already published
    const programResult = await client.query(
        'SELECT status, published_at FROM programs WHERE id = $1',
        [programId]
    );

    if (programResult.rows.length === 0) return;

    const program = programResult.rows[0];

    // If already published, don't change published_at
    if (program.status === 'published') return;

    // Check if program has at least one published lesson
    const publishedLessonsResult = await client.query(
        `SELECT COUNT(*) as count FROM lessons l
     JOIN terms t ON l.term_id = t.id
     WHERE t.program_id = $1 AND l.status = 'published'`,
        [programId]
    );

    const publishedCount = parseInt(publishedLessonsResult.rows[0].count);

    if (publishedCount > 0) {
        // Auto-publish program
        await client.query(
            `UPDATE programs 
       SET status = 'published', published_at = COALESCE(published_at, CURRENT_TIMESTAMP)
       WHERE id = $1`,
            [programId]
        );

        logger.info('Program auto-published', { programId });
    }
}

module.exports = router;
