const axios = require('axios');

const API_URL = 'http://localhost:5000/api';
// We need a token. Since we don't have one easily accessibly in a script without logging in, 
// we'll simulate the login flow first or rely on the backend possibly being open (it's not).
// Let's login first.

async function updateContent() {
    try {
        // 1. Login
        console.log('Logging in...');
        const loginRes = await axios.post(`${API_URL}/auth/login`, {
            email: 'editor@cms.com',
            password: 'editor123'
        });
        const token = loginRes.data.token;
        const headers = { Authorization: `Bearer ${token}` };

        // 2. Get Programs
        console.log('Fetching programs...');
        const progsRes = await axios.get(`${API_URL}/cms/programs`, { headers });
        const programs = progsRes.data.programs;

        // 3. Define Updates
        const updates = [
            {
                match: p => p.title.includes('Business Analytics'),
                newTitle: 'Business Analytics', // Fix typo if present
                poster: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?q=80&w=800&auto=format&fit=crop' // Data dashboard
            },
            {
                match: p => p.title.includes('Hindi'),
                poster: 'https://images.unsplash.com/photo-1576487248805-cf45f6bcc67f?q=80&w=800&auto=format&fit=crop' // India Gate/Culture
            },
            {
                match: p => p.title.includes('Digital Marketing'),
                poster: 'https://images.unsplash.com/photo-1533750349088-cd8773a6575c?q=80&w=800&auto=format&fit=crop' // Marketing/Social
            }
        ];

        // 4. Apply Updates
        for (const update of updates) {
            const program = programs.find(update.match);
            if (program) {
                console.log(`Updating ${program.title}...`);

                // Update Title if needed
                if (update.newTitle && program.title !== update.newTitle) {
                    await axios.put(`${API_URL}/cms/programs/${program.id}`,
                        { title: update.newTitle },
                        { headers }
                    );
                    console.log('  Updated title.');
                }

                // Add Poster
                // First, check if it already has a portrait poster, maybe delete it or just add new?
                // The API allows adding assets. Let's add a new one.
                await axios.post(`${API_URL}/cms/programs/${program.id}/assets`, {
                    asset_type: 'poster',
                    variant: 'portrait',
                    language: 'en', // Defaulting to en
                    url: update.poster
                }, { headers });
                console.log('  Added poster.');
            }
        }

        console.log('Done!');

    } catch (err) {
        console.error('Error:', err.response ? err.response.data : err.message);
    }
}

updateContent();
