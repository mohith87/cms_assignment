const { spawn, execSync, exec } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

// ANSI Color Codes
const colors = {
    HEADER: '\x1b[95m',
    BLUE: '\x1b[94m',
    CYAN: '\x1b[96m',
    GREEN: '\x1b[92m',
    WARNING: '\x1b[93m',
    FAIL: '\x1b[91m',
    ENDC: '\x1b[0m',
    BOLD: '\x1b[1m'
};

const processes = [];

const printHeader = (text) => {
    // Suppressed as per user request
};

const printSuccess = (text) => {
    // Suppressed as per user request
};

const printInfo = (text) => {
    // Suppressed as per user request
};

const printError = (text) => console.log(`${colors.FAIL}[ERROR] ${text}${colors.ENDC}`);

const cleanup = () => {
    processes.forEach(proc => {
        try {
            process.kill(proc.pid);
        } catch (e) { }
    });

    if (os.platform() === 'win32') {
        try {
            execSync('taskkill /F /IM node.exe', { stdio: 'ignore' });
        } catch (e) { }
    }
    process.exit(0);
};

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);

const isWindows = os.platform() === 'win32';
const npmCmd = isWindows ? 'npm.cmd' : 'npm';
const nodeCmd = isWindows ? 'node.exe' : 'node';

// Function to kill a process on a specific port
function killPort(port) {
    try {
        if (isWindows) {
            const output = execSync(`netstat -ano | findstr :${port}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
            const lines = output.split('\n');
            lines.forEach(line => {
                const parts = line.trim().split(/\s+/);
                if (parts.length > 4) {
                    const pid = parts[parts.length - 1];
                    if (parseInt(pid) > 0) {
                        try {
                            execSync(`taskkill /PID ${pid} /F`, { stdio: 'ignore' });
                        } catch (e) { }
                    }
                }
            });
        } else {
            execSync(`lsof -ti:${port} | xargs kill -9`, { stdio: 'ignore' });
        }
    } catch (e) {
        // Port might not be in use
    }
}

async function installDependencies() {
    try {
        console.log('Installing root dependencies...');
        execSync(`${npmCmd} install --no-audit`, { stdio: 'inherit', cwd: '.' });
        console.log('Installing frontend dependencies...');
        execSync(`${npmCmd} install --no-audit`, { stdio: 'inherit', cwd: 'frontend' });
        return true;
    } catch (e) {
        printError('Failed to install dependencies — see output above');
        return false;
    }
}

async function startDatabase() {
    try {
        // Check if docker command exists
        try {
            execSync('docker --version', { stdio: 'ignore' });
        } catch (e) {
            printError('Docker is not available on PATH. Please install Docker or start a Postgres instance on port 5432 and re-run Task.js');
            return false;
        }

        // Try to start existing container or run a new one
        try {
            const result = execSync('docker ps -a --filter name=cms_postgres --format "{{.Names}}"', { stdio: ['ignore', 'pipe', 'ignore'] }).toString();
            if (result.includes('cms_postgres')) {
                console.log('Starting existing cms_postgres container...');
                execSync('docker start cms_postgres', { stdio: 'inherit' });
            } else {
                console.log('Creating and starting cms_postgres container...');
                execSync('docker run -d --name cms_postgres -e POSTGRES_DB=cms_catalog -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres -p 5432:5432 postgres:15-alpine', { stdio: 'inherit' });
            }
        } catch (e) {
            printError('Failed to create/start Postgres container');
            return false;
        }

        // Wait for Postgres to accept connections
        console.log('Waiting for Postgres to become ready...');
        const { Client } = require('pg');
        const maxAttempts = 30;
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
                const client = new Client({ host: 'localhost', port: 5432, user: 'postgres', password: 'postgres', database: 'cms_catalog' });
                await client.connect();
                await client.end();
                console.log('Postgres is ready');
                return true;
            } catch (err) {
                process.stdout.write('.')
                await new Promise(r => setTimeout(r, 2000));
            }
        }

        printError('Timed out waiting for Postgres to become ready');
        return false;
    } catch (e) {
        printError(`Failed to start database: ${e.message}`);
        return false;
    }
}

async function runMigrations() {
    try {
        const env = { ...process.env, DB_HOST: 'localhost' };
        console.log('Running migrations...');
        execSync(`${nodeCmd} backend/migrations/run.js`, { env, stdio: 'inherit' });
        return true;
    } catch (e) {
        printError(`Failed to run migrations: ${e.message}`);
        return false;
    }
}

async function runSeed() {
    try {
        const env = { ...process.env, DB_HOST: 'localhost' };
        console.log('Seeding database (if needed)...');
        execSync(`${nodeCmd} backend/seed.js`, { env, stdio: 'inherit' });
        return true;
    } catch (e) {
        printError(`Failed to seed database: ${e.message}`);
        return false;
    }
}

function startBackend() {
    // Kill port 5000 first
    killPort(5000);
    const env = { ...process.env, DB_HOST: 'localhost', PORT: '5000' };
    const proc = spawn(nodeCmd, ['backend/server.js'], { env, stdio: 'inherit', shell: true });
    processes.push(proc);
    return proc;
}

function startWorker() {
    const env = { ...process.env, DB_HOST: 'localhost' };
    const proc = spawn(nodeCmd, ['backend/worker.js'], { env, stdio: 'inherit', shell: true });
    processes.push(proc);
    return proc;
}

function startFrontend() {
    // Kill port 5173 first
    killPort(5173);
    const env = { ...process.env, VITE_API_URL: 'http://localhost:5000/api' };
    const proc = spawn(npmCmd, ['run', 'dev'], { cwd: 'frontend', env, stdio: 'inherit', shell: true });
    processes.push(proc);
    return proc;
}

const printUrls = () => {
    // Clear screen first? No, just print the block
    console.log(`\n${colors.BOLD}Local URLs:${colors.ENDC}`);
    console.log(`  Frontend:  ${colors.CYAN}http://localhost:5173${colors.ENDC}`);
    console.log(`  API:       ${colors.CYAN}http://localhost:5000${colors.ENDC}`);
    console.log(`  Health:    ${colors.CYAN}http://localhost:5000/health${colors.ENDC}`);

    console.log(`\n${colors.BOLD}Test Credentials:${colors.ENDC}`);
    console.log(`  Admin:  ${colors.GREEN}admin@cms.com${colors.ENDC} / ${colors.GREEN}admin123${colors.ENDC}`);
    console.log(`  Editor: ${colors.GREEN}editor@cms.com${colors.ENDC} / ${colors.GREEN}editor123${colors.ENDC}`);
    console.log(`  Viewer: ${colors.GREEN}viewer@cms.com${colors.ENDC} / ${colors.GREEN}viewer123${colors.ENDC}`);

    console.log(`\n${colors.WARNING}Press Ctrl+C to stop all services${colors.ENDC}\n`);
};

async function main() {
    // No header printing

    // Kill existing ports to avoid EADDRINUSE
    killPort(5000);
    killPort(5173);

    await installDependencies();

    if (!await startDatabase()) process.exit(1);
    if (!await runMigrations()) process.exit(1);
    if (!await runSeed()) process.exit(1);

    startBackend();
    // small delay to let backend bind
    await new Promise(resolve => setTimeout(resolve, 2000));

    startWorker();
    startFrontend();

    // Give time for services to stabilize
    setTimeout(printUrls, 4000);

    // Keep alive
    setInterval(() => { }, 1000);
}

main();
