const bcrypt = require('bcryptjs');
require('dotenv').config();

const db = require('./config/database');
const logger = require('./utils/logger');

// Comprehensive program data
const programsData = [
    {
        title: 'Complete Telugu Language Course',
        description: 'Master Telugu from basics to advanced level with interactive video lessons and cultural insights',
        language_primary: 'te',
        languages_available: ['te', 'en', 'hi'],
        topics: ['Language Learning'],
        terms: [
            {
                term_number: 1,
                title: 'Beginner Level',
                lessons: [
                    { lesson_number: 1, title: 'Introduction to Telugu Alphabet', content_type: 'video', duration_ms: 600000, status: 'published' },
                    { lesson_number: 2, title: 'Basic Vowels and Consonants', content_type: 'video', duration_ms: 720000, status: 'published' },
                    { lesson_number: 3, title: 'Common Greetings and Phrases', content_type: 'video', duration_ms: 540000, status: 'scheduled' }
                ]
            }
        ]
    },
    {
        title: 'Data Science Fundamentals',
        description: 'Learn the core concepts of data science including statistics, Python programming, and machine learning basics',
        language_primary: 'en',
        languages_available: ['en'],
        topics: ['Technology', 'Mathematics'],
        terms: [
            {
                term_number: 1,
                title: 'Introduction to Data Science',
                lessons: [
                    { lesson_number: 1, title: 'What is Data Science?', content_type: 'video', duration_ms: 900000, status: 'published' },
                    { lesson_number: 2, title: 'Python for Data Science', content_type: 'article', is_paid: true, status: 'published' },
                    { lesson_number: 3, title: 'Data Visualization Basics', content_type: 'video', duration_ms: 1200000, is_paid: true, status: 'draft' }
                ]
            }
        ]
    },
    {
        title: 'Web Development Bootcamp',
        description: 'Complete web development course covering HTML, CSS, JavaScript, React, and Node.js',
        language_primary: 'en',
        languages_available: ['en', 'hi'],
        topics: ['Technology'],
        terms: [
            {
                term_number: 1,
                title: 'Frontend Fundamentals',
                lessons: [
                    { lesson_number: 1, title: 'HTML & CSS Basics', content_type: 'video', duration_ms: 1800000, status: 'published' },
                    { lesson_number: 2, title: 'JavaScript Essentials', content_type: 'video', duration_ms: 2100000, status: 'published' }
                ]
            },
            {
                term_number: 2,
                title: 'Advanced Frontend',
                lessons: [
                    { lesson_number: 1, title: 'React Fundamentals', content_type: 'video', duration_ms: 2400000, is_paid: true, status: 'published' }
                ]
            }
        ]
    },
    {
        title: 'Digital Marketing Mastery',
        description: 'Learn SEO, social media marketing, content strategy, and analytics to grow your business online',
        language_primary: 'en',
        languages_available: ['en', 'hi'],
        topics: ['Technology'],
        terms: [
            {
                term_number: 1,
                title: 'Marketing Foundations',
                lessons: [
                    { lesson_number: 1, title: 'Introduction to Digital Marketing', content_type: 'video', duration_ms: 1200000, status: 'published' },
                    { lesson_number: 2, title: 'SEO Fundamentals', content_type: 'video', duration_ms: 1500000, status: 'published' }
                ]
            }
        ]
    },
    {
        title: 'Machine Learning with Python',
        description: 'Comprehensive course on machine learning algorithms, neural networks, and deep learning',
        language_primary: 'en',
        languages_available: ['en'],
        topics: ['Technology', 'Mathematics'],
        terms: [
            {
                term_number: 1,
                title: 'ML Basics',
                lessons: [
                    { lesson_number: 1, title: 'Introduction to Machine Learning', content_type: 'video', duration_ms: 1800000, status: 'published' },
                    { lesson_number: 2, title: 'Supervised Learning', content_type: 'video', duration_ms: 2100000, is_paid: true, status: 'published' }
                ]
            }
        ]
    },
    {
        title: 'Hindi Language for Beginners',
        description: 'Learn Hindi from scratch with focus on conversation, grammar, and cultural context',
        language_primary: 'hi',
        languages_available: ['hi', 'en'],
        topics: ['Language Learning'],
        terms: [
            {
                term_number: 1,
                title: 'Getting Started',
                lessons: [
                    { lesson_number: 1, title: 'Hindi Alphabet - Devanagari Script', content_type: 'video', duration_ms: 900000, status: 'published' },
                    { lesson_number: 2, title: 'Basic Conversations', content_type: 'video', duration_ms: 1200000, status: 'published' }
                ]
            }
        ]
    },
    {
        title: 'Photography Masterclass',
        description: 'Professional photography course covering composition, lighting, editing, and business skills',
        language_primary: 'en',
        languages_available: ['en'],
        topics: ['Arts'],
        terms: [
            {
                term_number: 1,
                title: 'Camera Basics',
                lessons: [
                    { lesson_number: 1, title: 'Understanding Your Camera', content_type: 'video', duration_ms: 1500000, status: 'published' },
                    { lesson_number: 2, title: 'Composition Techniques', content_type: 'video', duration_ms: 1800000, status: 'published' }
                ]
            }
        ]
    },
    {
        title: 'Mathematics for Competitive Exams',
        description: 'Advanced mathematics preparation for competitive exams with problem-solving strategies',
        language_primary: 'en',
        languages_available: ['en', 'hi', 'te'],
        topics: ['Mathematics'],
        terms: [
            {
                term_number: 1,
                title: 'Algebra & Calculus',
                lessons: [
                    { lesson_number: 1, title: 'Advanced Algebra', content_type: 'video', duration_ms: 2100000, status: 'published' },
                    { lesson_number: 2, title: 'Calculus Fundamentals', content_type: 'video', duration_ms: 2400000, is_paid: true, status: 'published' }
                ]
            }
        ]
    },
    {
        title: 'Business Analytics',
        description: 'Learn data-driven decision making, business intelligence, and analytics tools',
        language_primary: 'en',
        languages_available: ['en'],
        topics: ['Technology', 'Mathematics'],
        terms: [
            {
                term_number: 1,
                title: 'Analytics Fundamentals',
                lessons: [
                    { lesson_number: 1, title: 'Introduction to Business Analytics', content_type: 'video', duration_ms: 1200000, status: 'published' },
                    { lesson_number: 2, title: 'Excel for Analytics', content_type: 'video', duration_ms: 1800000, status: 'published' }
                ]
            }
        ]
    },
    {
        title: 'Graphic Design Essentials',
        description: 'Master Adobe Photoshop, Illustrator, and design principles for professional graphics',
        language_primary: 'en',
        languages_available: ['en', 'hi'],
        topics: ['Arts', 'Technology'],
        terms: [
            {
                term_number: 1,
                title: 'Design Basics',
                lessons: [
                    { lesson_number: 1, title: 'Introduction to Graphic Design', content_type: 'video', duration_ms: 1500000, status: 'published' },
                    { lesson_number: 2, title: 'Color Theory and Typography', content_type: 'video', duration_ms: 1800000, status: 'published' }
                ]
            }
        ]
    },
    {
        title: 'Physics for Class 12',
        description: 'Complete physics curriculum for 12th grade covering mechanics, electromagnetism, and modern physics',
        language_primary: 'en',
        languages_available: ['en', 'hi', 'te'],
        topics: ['Science'],
        terms: [
            {
                term_number: 1,
                title: 'Mechanics',
                lessons: [
                    { lesson_number: 1, title: 'Laws of Motion', content_type: 'video', duration_ms: 1800000, status: 'published' },
                    { lesson_number: 2, title: 'Work, Energy and Power', content_type: 'video', duration_ms: 2100000, status: 'published' }
                ]
            }
        ]
    },
    {
        title: 'English Speaking Course',
        description: 'Improve your English speaking skills with practical exercises and real-world conversations',
        language_primary: 'en',
        languages_available: ['en', 'hi', 'te'],
        topics: ['Language Learning'],
        terms: [
            {
                term_number: 1,
                title: 'Speaking Fundamentals',
                lessons: [
                    { lesson_number: 1, title: 'Pronunciation Basics', content_type: 'video', duration_ms: 900000, status: 'published' },
                    { lesson_number: 2, title: 'Common Conversations', content_type: 'video', duration_ms: 1200000, status: 'published' }
                ]
            }
        ]
    },
    {
        title: 'Mobile App Development',
        description: 'Build iOS and Android apps using React Native and Flutter',
        language_primary: 'en',
        languages_available: ['en'],
        topics: ['Technology'],
        terms: [
            {
                term_number: 1,
                title: 'Getting Started',
                lessons: [
                    { lesson_number: 1, title: 'Introduction to Mobile Development', content_type: 'video', duration_ms: 1500000, status: 'published' },
                    { lesson_number: 2, title: 'React Native Basics', content_type: 'video', duration_ms: 2400000, is_paid: true, status: 'published' }
                ]
            }
        ]
    },
    {
        title: 'Financial Planning & Investment',
        description: 'Learn personal finance, investment strategies, and wealth management',
        language_primary: 'en',
        languages_available: ['en', 'hi'],
        topics: ['Mathematics'],
        terms: [
            {
                term_number: 1,
                title: 'Finance Basics',
                lessons: [
                    { lesson_number: 1, title: 'Introduction to Personal Finance', content_type: 'video', duration_ms: 1200000, status: 'published' },
                    { lesson_number: 2, title: 'Investment Fundamentals', content_type: 'video', duration_ms: 1800000, is_paid: true, status: 'published' }
                ]
            }
        ]
    },
    {
        title: 'Chemistry for Competitive Exams',
        description: 'Comprehensive chemistry preparation covering organic, inorganic, and physical chemistry',
        language_primary: 'en',
        languages_available: ['en', 'hi'],
        topics: ['Science'],
        terms: [
            {
                term_number: 1,
                title: 'Organic Chemistry',
                lessons: [
                    { lesson_number: 1, title: 'Basic Organic Chemistry', content_type: 'video', duration_ms: 2100000, status: 'published' },
                    { lesson_number: 2, title: 'Reaction Mechanisms', content_type: 'video', duration_ms: 2400000, status: 'published' }
                ]
            }
        ]
    }
];

async function seed() {
    const client = await db.pool.connect();

    try {
        await client.query('BEGIN');

        logger.info('🌱 Starting database seeding...');

        // Create users
        logger.info('Creating users...');
        const adminPassword = await bcrypt.hash('admin123', 10);
        const editorPassword = await bcrypt.hash('editor123', 10);
        const viewerPassword = await bcrypt.hash('viewer123', 10);

        await client.query(
            `INSERT INTO users (email, password_hash, full_name, role)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO NOTHING`,
            ['admin@cms.com', adminPassword, 'Admin User', 'admin']
        );

        await client.query(
            `INSERT INTO users (email, password_hash, full_name, role)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO NOTHING`,
            ['editor@cms.com', editorPassword, 'Editor User', 'editor']
        );

        await client.query(
            `INSERT INTO users (email, password_hash, full_name, role)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO NOTHING`,
            ['viewer@cms.com', viewerPassword, 'Viewer User', 'viewer']
        );

        logger.info('✅ Users created');

        // Create topics
        logger.info('Creating topics...');
        const topicsData = ['Technology', 'Science', 'Mathematics', 'Language Learning', 'Arts'];
        const topicIds = {};

        for (const topicName of topicsData) {
            const result = await client.query(
                'INSERT INTO topics (name) VALUES ($1) RETURNING id',
                [topicName]
            );
            topicIds[topicName] = result.rows[0].id;
        }

        logger.info('✅ Topics created');

        let scheduledLessonTime = null;
        let programCount = 0;

        // Create programs
        for (const programData of programsData) {
            programCount++;
            logger.info(`Creating Program ${programCount}: ${programData.title}...`);

            const programResult = await client.query(
                `INSERT INTO programs (title, description, language_primary, languages_available, status)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id`,
                [
                    programData.title,
                    programData.description,
                    programData.language_primary,
                    programData.languages_available,
                    'draft'
                ]
            );

            const programId = programResult.rows[0].id;

            // Link topics
            for (const topicName of programData.topics) {
                if (topicIds[topicName]) {
                    await client.query(
                        'INSERT INTO program_topics (program_id, topic_id) VALUES ($1, $2)',
                        [programId, topicIds[topicName]]
                    );
                }
            }

            // Add program assets
            const languages = programData.languages_available;
            for (const lang of languages) {
                const variants = ['portrait', 'landscape'];
                for (const variant of variants) {
                    await client.query(
                        `INSERT INTO program_assets (program_id, language, variant, asset_type, url)
             VALUES ($1, $2, $3, $4, $5)`,
                        [programId, lang, variant, 'poster', `https://picsum.photos/seed/${programId}-${lang}-${variant}/${variant === 'portrait' ? '400/600' : '800/450'}`]
                    );
                }
            }

            // Create terms and lessons
            for (const termData of programData.terms) {
                const termResult = await client.query(
                    `INSERT INTO terms (program_id, term_number, title)
           VALUES ($1, $2, $3)
           RETURNING id`,
                    [programId, termData.term_number, termData.title]
                );

                const termId = termResult.rows[0].id;

                // Create lessons
                for (const lessonData of termData.lessons) {
                    const contentUrls = {};
                    contentUrls[programData.language_primary] = `https://example.com/videos/${programId}-${lessonData.lesson_number}.mp4`;

                    let status = lessonData.status || 'draft';
                    let publishAt = null;
                    let publishedAt = null;

                    // First scheduled lesson gets scheduled for 2 minutes from now
                    if (status === 'scheduled' && !scheduledLessonTime) {
                        scheduledLessonTime = new Date(Date.now() + 2 * 60 * 1000);
                        publishAt = scheduledLessonTime;
                    } else if (status === 'published') {
                        publishedAt = new Date();
                    }

                    const lessonResult = await client.query(
                        `INSERT INTO lessons (
              term_id, lesson_number, title, content_type, duration_ms, is_paid,
              content_language_primary, content_languages_available, content_urls_by_language,
              status, publish_at, published_at
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
            RETURNING id`,
                        [
                            termId,
                            lessonData.lesson_number,
                            lessonData.title,
                            lessonData.content_type,
                            lessonData.duration_ms || null,
                            lessonData.is_paid || false,
                            programData.language_primary,
                            programData.languages_available,
                            JSON.stringify(contentUrls),
                            status,
                            publishAt,
                            publishedAt
                        ]
                    );

                    const lessonId = lessonResult.rows[0].id;

                    // Add lesson assets
                    for (const lang of programData.languages_available) {
                        const variants = ['portrait', 'landscape'];
                        for (const variant of variants) {
                            await client.query(
                                `INSERT INTO lesson_assets (lesson_id, language, variant, asset_type, url)
                 VALUES ($1, $2, $3, $4, $5)`,
                                [lessonId, lang, variant, 'thumbnail', `https://picsum.photos/seed/l${lessonId}-${lang}-${variant}/${variant === 'portrait' ? '400/600' : '800/450'}`]
                            );
                        }
                    }
                }
            }

            logger.info(`✅ Program ${programCount} created`);
        }

        // Auto-publish programs that have published lessons
        await client.query(
            `UPDATE programs 
       SET status = 'published', published_at = CURRENT_TIMESTAMP
       WHERE id IN (
         SELECT DISTINCT p.id 
         FROM programs p
         JOIN terms t ON p.id = t.program_id
         JOIN lessons l ON t.id = l.term_id
         WHERE l.status = 'published'
       )`
        );

        logger.info('✅ Programs auto-published');

        await client.query('COMMIT');

        logger.info('');
        logger.info('🎉 Seeding completed successfully!');
        logger.info('');
        logger.info(`📊 Created ${programCount} programs with comprehensive content`);
        logger.info('');
        logger.info('📝 Test Credentials:');
        logger.info('   Admin:  admin@cms.com / admin123');
        logger.info('   Editor: editor@cms.com / editor123');
        logger.info('   Viewer: viewer@cms.com / viewer123');
        logger.info('');
        if (scheduledLessonTime) {
            logger.info(`⏰ Scheduled lesson will publish at: ${scheduledLessonTime.toISOString()}`);
            logger.info('');
        }

        process.exit(0);
    } catch (error) {
        await client.query('ROLLBACK');
        logger.error('Seeding failed', { error: error.message, stack: error.stack });
        process.exit(1);
    } finally {
        client.release();
    }
}

seed();
