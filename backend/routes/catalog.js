const express = require('express');
const db = require('../config/database');
const logger = require('../utils/logger');

const router = express.Router();

// ==================== PUBLIC CATALOG API ====================

// Get published programs
router.get('/programs', async (req, res) => {
    try {
        const { language, topic, limit = 20, cursor } = req.query;

        let query = `
      SELECT DISTINCT p.*,
        COALESCE(
          json_agg(DISTINCT jsonb_build_object('id', t.id, 'name', t.name)) 
          FILTER (WHERE t.id IS NOT NULL), '[]'
        ) as topics,
        (
          SELECT json_object_agg(pa.language, 
            json_object_agg(pa.variant, pa.url)
          )
          FROM (
            SELECT language, variant, url
            FROM program_assets
            WHERE program_id = p.id AND asset_type = 'poster'
          ) pa
          GROUP BY pa.language
        ) as poster_assets
      FROM programs p
      LEFT JOIN program_topics pt ON p.id = pt.program_id
      LEFT JOIN topics t ON pt.topic_id = t.id
      WHERE p.status = 'published'
      AND EXISTS (
        SELECT 1 FROM terms tm
        JOIN lessons l ON tm.id = l.term_id
        WHERE tm.program_id = p.id AND l.status = 'published'
      )
    `;

        const params = [];
        let paramCount = 1;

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

        if (cursor) {
            query += ` AND p.published_at < $${paramCount}`;
            params.push(cursor);
            paramCount++;
        }

        query += ` GROUP BY p.id ORDER BY p.published_at DESC LIMIT $${paramCount}`;
        params.push(parseInt(limit) + 1); // Fetch one extra for next cursor

        const result = await db.query(query, params);

        const hasMore = result.rows.length > parseInt(limit);
        const programs = hasMore ? result.rows.slice(0, -1) : result.rows;
        const nextCursor = hasMore ? programs[programs.length - 1].published_at : null;

        // Format response
        const formattedPrograms = programs.map(p => ({
            id: p.id,
            title: p.title,
            description: p.description,
            language_primary: p.language_primary,
            languages_available: p.languages_available,
            status: p.status,
            published_at: p.published_at,
            topics: p.topics,
            assets: {
                posters: p.poster_assets || {},
            },
        }));

        res.set('Cache-Control', 'public, max-age=300'); // 5 minutes cache

        res.json({
            programs: formattedPrograms,
            pagination: {
                limit: parseInt(limit),
                cursor: nextCursor,
                has_more: hasMore,
            },
        });
    } catch (error) {
        logger.error('Get catalog programs error', { error: error.message });
        res.status(500).json({
            code: 'INTERNAL_ERROR',
            message: 'Failed to fetch programs',
        });
    }
});

// Get single program with published lessons
router.get('/programs/:id', async (req, res) => {
    try {
        const { id } = req.params;

        // Get program
        const programResult = await db.query(
            `SELECT p.*,
        COALESCE(
          json_agg(DISTINCT jsonb_build_object('id', t.id, 'name', t.name)) 
          FILTER (WHERE t.id IS NOT NULL), '[]'
        ) as topics
       FROM programs p
       LEFT JOIN program_topics pt ON p.id = pt.program_id
       LEFT JOIN topics t ON pt.topic_id = t.id
       WHERE p.id = $1 AND p.status = 'published'
       GROUP BY p.id`,
            [id]
        );

        if (programResult.rows.length === 0) {
            return res.status(404).json({
                code: 'NOT_FOUND',
                message: 'Program not found',
            });
        }

        const program = programResult.rows[0];

        // Get program assets
        const programAssetsResult = await db.query(
            `SELECT language, variant, url
       FROM program_assets
       WHERE program_id = $1 AND asset_type = 'poster'`,
            [id]
        );

        // Format program assets
        const posterAssets = {};
        programAssetsResult.rows.forEach(asset => {
            if (!posterAssets[asset.language]) {
                posterAssets[asset.language] = {};
            }
            posterAssets[asset.language][asset.variant] = asset.url;
        });

        // Get terms with published lessons only
        const termsResult = await db.query(
            `SELECT t.id, t.term_number, t.title,
        COALESCE(
          json_agg(
            json_build_object(
              'id', l.id,
              'lesson_number', l.lesson_number,
              'title', l.title,
              'content_type', l.content_type,
              'duration_ms', l.duration_ms,
              'is_paid', l.is_paid,
              'content_language_primary', l.content_language_primary,
              'content_languages_available', l.content_languages_available,
              'content_urls_by_language', l.content_urls_by_language,
              'subtitle_languages', l.subtitle_languages,
              'subtitle_urls_by_language', l.subtitle_urls_by_language,
              'published_at', l.published_at
            ) ORDER BY l.lesson_number
          ) FILTER (WHERE l.id IS NOT NULL AND l.status = 'published'), '[]'
        ) as lessons
       FROM terms t
       LEFT JOIN lessons l ON t.id = l.term_id AND l.status = 'published'
       WHERE t.program_id = $1
       GROUP BY t.id
       HAVING COUNT(l.id) FILTER (WHERE l.status = 'published') > 0
       ORDER BY t.term_number`,
            [id]
        );

        // Get lesson assets for all published lessons
        const lessonIds = termsResult.rows.flatMap(term =>
            term.lessons.map(l => l.id)
        );

        let lessonAssetsMap = {};
        if (lessonIds.length > 0) {
            const lessonAssetsResult = await db.query(
                `SELECT lesson_id, language, variant, url
         FROM lesson_assets
         WHERE lesson_id = ANY($1) AND asset_type = 'thumbnail'`,
                [lessonIds]
            );

            lessonAssetsResult.rows.forEach(asset => {
                if (!lessonAssetsMap[asset.lesson_id]) {
                    lessonAssetsMap[asset.lesson_id] = {};
                }
                if (!lessonAssetsMap[asset.lesson_id][asset.language]) {
                    lessonAssetsMap[asset.lesson_id][asset.language] = {};
                }
                lessonAssetsMap[asset.lesson_id][asset.language][asset.variant] = asset.url;
            });
        }

        // Format terms with lesson assets
        const formattedTerms = termsResult.rows.map(term => ({
            ...term,
            lessons: term.lessons.map(lesson => ({
                ...lesson,
                assets: {
                    thumbnails: lessonAssetsMap[lesson.id] || {},
                },
            })),
        }));

        res.set('Cache-Control', 'public, max-age=300'); // 5 minutes cache

        res.json({
            id: program.id,
            title: program.title,
            description: program.description,
            language_primary: program.language_primary,
            languages_available: program.languages_available,
            published_at: program.published_at,
            topics: program.topics,
            assets: {
                posters: posterAssets,
            },
            terms: formattedTerms,
        });
    } catch (error) {
        logger.error('Get catalog program error', { error: error.message });
        res.status(500).json({
            code: 'INTERNAL_ERROR',
            message: 'Failed to fetch program',
        });
    }
});

// Get single published lesson
router.get('/lessons/:id', async (req, res) => {
    try {
        const { id } = req.params;

        const lessonResult = await db.query(
            'SELECT * FROM lessons WHERE id = $1 AND status = $2',
            [id, 'published']
        );

        if (lessonResult.rows.length === 0) {
            return res.status(404).json({
                code: 'NOT_FOUND',
                message: 'Lesson not found',
            });
        }

        const lesson = lessonResult.rows[0];

        // Get lesson assets
        const assetsResult = await db.query(
            `SELECT language, variant, url
       FROM lesson_assets
       WHERE lesson_id = $1 AND asset_type = 'thumbnail'`,
            [id]
        );

        // Format assets
        const thumbnailAssets = {};
        assetsResult.rows.forEach(asset => {
            if (!thumbnailAssets[asset.language]) {
                thumbnailAssets[asset.language] = {};
            }
            thumbnailAssets[asset.language][asset.variant] = asset.url;
        });

        res.set('Cache-Control', 'public, max-age=300'); // 5 minutes cache

        res.json({
            id: lesson.id,
            lesson_number: lesson.lesson_number,
            title: lesson.title,
            content_type: lesson.content_type,
            duration_ms: lesson.duration_ms,
            is_paid: lesson.is_paid,
            content_language_primary: lesson.content_language_primary,
            content_languages_available: lesson.content_languages_available,
            content_urls_by_language: lesson.content_urls_by_language,
            subtitle_languages: lesson.subtitle_languages,
            subtitle_urls_by_language: lesson.subtitle_urls_by_language,
            published_at: lesson.published_at,
            assets: {
                thumbnails: thumbnailAssets,
            },
        });
    } catch (error) {
        logger.error('Get catalog lesson error', { error: error.message });
        res.status(500).json({
            code: 'INTERNAL_ERROR',
            message: 'Failed to fetch lesson',
        });
    }
});

// Get all topics
router.get('/topics', async (req, res) => {
    try {
        const result = await db.query('SELECT * FROM topics ORDER BY name');

        res.set('Cache-Control', 'public, max-age=3600'); // 1 hour cache

        res.json({ topics: result.rows });
    } catch (error) {
        logger.error('Get topics error', { error: error.message });
        res.status(500).json({
            code: 'INTERNAL_ERROR',
            message: 'Failed to fetch topics',
        });
    }
});

module.exports = router;
