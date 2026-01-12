const fs = require('fs');
const path = require('path');
const db = require('../config/database');

async function runMigrations() {
    try {
        console.log('🚀 Starting database migrations...');

        // Read migration file
        const migrationPath = path.join(__dirname, '001_initial_schema.sql');
        const migrationSQL = fs.readFileSync(migrationPath, 'utf8');

        // Execute migration
        await db.query(migrationSQL);

        console.log('✅ Migrations completed successfully!');
        process.exit(0);
    } catch (error) {
        console.error('❌ Migration failed:', error);
        process.exit(1);
    }
}

runMigrations();
