const express = require('express');
const router = express.Router();
const OpenAI = require('openai');

// Initialize Groq client (using OpenAI SDK)
const openai = new OpenAI({
    apiKey: process.env.GROQ_API_KEY,
    baseURL: 'https://api.groq.com/openai/v1'
});

// System prompt for the AI assistant
const SYSTEM_PROMPT = `You are a helpful customer support assistant for the CMS Catalog System. You can answer any query related to the platform, its features, usage, troubleshooting, or technical details.

**About the System:**
The CMS Catalog System is an educational content management platform that allows internal teams to manage Programs, Terms, and Lessons with scheduled publishing capabilities.

**Key Features:**
1. **Programs → Terms → Lessons Hierarchy**: Organize educational content in a structured way
2. **Multi-Language Support**: Content available in Telugu, English, and Hindi
3. **Scheduled Publishing**: Schedule lessons to publish automatically at specific times
4. **Role-Based Access**: Three roles - Admin (full access), Editor (manage content), Viewer (read-only)
5. **Asset Management**: Support for posters and thumbnails in multiple variants (portrait, landscape, square, banner)
6. **Public Catalog API**: RESTful API for consuming published content
7. **Worker/Scheduler**: Background worker that auto-publishes scheduled lessons every minute

**User Roles:**
- **Admin**: Full access including user management
- **Editor**: Can create, edit, publish, schedule, and archive content
- **Viewer**: Read-only access to the CMS

**Test Credentials:**
- Admin: admin@cms.com / admin123
- Editor: editor@cms.com / editor123
- Viewer: viewer@cms.com / viewer123

**Access URLs:**
- Frontend: http://localhost:5173
- Backend API: http://localhost:5000
- Health Check: http://localhost:5000/health

**Common Tasks:**
1. **Login**: Use quick login buttons or enter credentials manually
2. **Create Program**: Navigate to Programs → Create Program
3. **Add Lessons**: Click on a program → Add Term → Add Lessons
4. **Publish Lesson**: Click "Publish Now" on a draft lesson
5. **Schedule Lesson**: Click "Schedule" and set a future date/time
6. **View Public Catalog**: Access /api/catalog/programs endpoint

**Publishing Workflow:**
- Draft → Scheduled → Published → Archived
- Programs auto-publish when they have at least 1 published lesson
- Worker runs every 60 seconds to auto-publish scheduled lessons

**Troubleshooting:**
- If login is stuck: Check that backend is running on port 5000
- If data not showing: Ensure database is seeded (run python Task.py)
- If worker not publishing: Check that scheduled time has passed

Your role is to:
1. Answer questions about how to use the system
2. Help troubleshoot issues
3. Explain features and workflows
4. Guide users through common tasks
5. Provide technical support

Be friendly, helpful, and concise. If you don't know something specific about the implementation, acknowledge it and suggest checking the README.md or documentation.`;

// Store conversation history per session
const conversationHistory = new Map();

/**
 * POST /api/support/chat
 * Send a message to the AI support assistant
 */
router.post('/chat', async (req, res) => {
    try {
        const { message, sessionId } = req.body;

        if (!message) {
            return res.status(400).json({ message: 'Message is required' });
        }

        // Get or create conversation history for this session
        const session = sessionId || `session_${Date.now()}`;
        if (!conversationHistory.has(session)) {
            conversationHistory.set(session, []);
        }

        const history = conversationHistory.get(session);

        // Add user message to history
        history.push({
            role: 'user',
            content: message
        });

        // Keep only last 10 messages to avoid token limits
        if (history.length > 10) {
            history.splice(0, history.length - 10);
        }

        // Call Groq API
        try {
            if (!process.env.GROQ_API_KEY) {
                console.error('Missing Groq API Key');
                throw new Error('Groq API key not configured on server');
            }

            console.log('Sending request to Groq...');

            const completion = await openai.chat.completions.create({
                model: 'llama-3.3-70b-versatile',
                messages: [
                    { role: 'system', content: SYSTEM_PROMPT },
                    ...history
                ],
                temperature: 0.7,
                max_tokens: 1024
            });

            const assistantMessage = completion.choices[0].message.content;

            // Add assistant response to history
            history.push({
                role: 'assistant',
                content: assistantMessage
            });

            // Update conversation history
            conversationHistory.set(session, history);

            res.json({
                message: assistantMessage,
                sessionId: session
            });
        } catch (apiError) {
            console.error('OpenAI API Call Failed:', apiError.message);
            if (apiError.response) {
                console.error('OpenAI Response Data:', apiError.response.data);
            }
            throw apiError;
        }

    } catch (error) {
        console.error('AI Support Error:', error);

        // Handle OpenAI API errors
        if (error.response) {
            return res.status(error.response.status).json({
                message: 'AI service error',
                error: error.response.data
            });
        }

        res.status(500).json({
            message: 'Failed to get AI response',
            error: error.message
        });
    }
});

/**
 * DELETE /api/support/session/:sessionId
 * Clear conversation history for a session
 */
router.delete('/session/:sessionId', (req, res) => {
    const { sessionId } = req.params;

    if (conversationHistory.has(sessionId)) {
        conversationHistory.delete(sessionId);
        res.json({ message: 'Session cleared' });
    } else {
        res.status(404).json({ message: 'Session not found' });
    }
});

/**
 * GET /api/support/health
 * Check if AI support is configured
 */
router.get('/health', (req, res) => {
    const isConfigured = !!process.env.GROQ_API_KEY;

    res.json({
        status: isConfigured ? 'OK' : 'NOT_CONFIGURED',
        message: isConfigured
            ? 'AI support is ready (Groq)'
            : 'Groq API key not configured'
    });
});

module.exports = router;
