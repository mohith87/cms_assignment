const cron = require('node-cron');
require('dotenv').config();

const db = require('./config/database');
const logger = require('./utils/logger');

const WORKER_INTERVAL_MS = parseInt(process.env.WORKER_INTERVAL_MS) || 60000;

// Convert milliseconds to cron expression
function getCronExpression(intervalMs) {
    const seconds = Math.floor(intervalMs / 1000);
    if (seconds < 60) {
        return `*/${seconds} * * * * *`;
    }
    const minutes = Math.floor(seconds / 60);
    return `*/${minutes} * * * *`;
}

async function publishScheduledLessons() {
    const client = await db.pool.connect();

    try {
        await client.query('BEGIN');

        // Find lessons to publish (with row locking for concurrency safety)
        const lessonsResult = await client.query(
            `SELECT l.*, t.program_id
       FROM lessons l
       JOIN terms t ON l.term_id = t.id
       WHERE l.status = 'scheduled' 
       AND l.publish_at <= CURRENT_TIMESTAMP
       FOR UPDATE SKIP LOCKED`
        );

        if (lessonsResult.rows.length === 0) {
            await client.query('COMMIT');
            logger.info('No lessons to publish');
            return;
        }

        logger.info(`Found ${lessonsResult.rows.length} lessons to publish`);

        // Publish each lesson
        for (const lesson of lessonsResult.rows) {
            try {
                // Update lesson status
                await client.query(
                    `UPDATE lessons 
           SET status = 'published', 
               published_at = CURRENT_TIMESTAMP,
               publish_at = NULL
           WHERE id = $1 AND status = 'scheduled'`,
                    [lesson.id]
                );

                logger.info('Lesson published', {
                    lessonId: lesson.id,
                    title: lesson.title,
                    scheduledFor: lesson.publish_at,
                });

                // Auto-publish program if needed
                await autoPublishProgram(client, lesson.program_id);

            } catch (error) {
                logger.error('Failed to publish lesson', {
                    lessonId: lesson.id,
                    error: error.message,
                });
            }
        }

        await client.query('COMMIT');
        logger.info(`Successfully published ${lessonsResult.rows.length} lessons`);

    } catch (error) {
        await client.query('ROLLBACK');
        logger.error('Publish worker error', { error: error.message, stack: error.stack });
    } finally {
        client.release();
    }
}

async function autoPublishProgram(client, programId) {
    try {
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
            // Auto-publish program (only set published_at if not already set)
            await client.query(
                `UPDATE programs 
         SET status = 'published', 
             published_at = COALESCE(published_at, CURRENT_TIMESTAMP)
         WHERE id = $1`,
                [programId]
            );

            logger.info('Program auto-published', { programId });
        }
    } catch (error) {
        logger.error('Auto-publish program error', {
            programId,
            error: error.message,
        });
    }
}

// Initialize worker
async function startWorker() {
    logger.info('🤖 Starting scheduled publishing worker...');
    logger.info(`⏰ Interval: ${WORKER_INTERVAL_MS}ms (${WORKER_INTERVAL_MS / 1000}s)`);

    // Test database connection
    try {
        await db.query('SELECT 1');
        logger.info('✅ Database connection successful');
    } catch (error) {
        logger.error('❌ Database connection failed', { error: error.message });
        process.exit(1);
    }

    // Run immediately on startup
    logger.info('Running initial publish check...');
    await publishScheduledLessons();

    // Schedule recurring job
    const cronExpression = getCronExpression(WORKER_INTERVAL_MS);
    logger.info(`Scheduling cron job: ${cronExpression}`);

    cron.schedule(cronExpression, async () => {
        logger.info('Running scheduled publish check...');
        await publishScheduledLessons();
    });

    logger.info('✅ Worker started successfully');
}

// Start the worker
startWorker().catch(error => {
    logger.error('Worker startup failed', { error: error.message });
    process.exit(1);
});

// Graceful shutdown
process.on('SIGTERM', () => {
    logger.info('SIGTERM received, shutting down worker');
    process.exit(0);
});

process.on('SIGINT', () => {
    logger.info('SIGINT received, shutting down worker');
    process.exit(0);
});
