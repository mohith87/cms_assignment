

# CMS Catalog System

> **Admin CMS + Public Catalog API + Scheduled Publishing**

A full-stack content management system for managing educational programs, terms, and lessons with scheduled publishing capabilities, multi-language support, and a public catalog API.

## 🏗️ Architecture Overview

```
┌─────────────────┐
│   Frontend      │
│  (React+Vite)   │
│   Port: 5173    │
└────────┬────────┘
         │
         ├─────────────────┐
         │                 │
┌────────▼────────┐ ┌─────▼──────────┐
│   CMS API       │ │  Catalog API   │
│  (Express.js)   │ │   (Public)     │
│   Port: 5000    │ │                │
└────────┬────────┘ └────────────────┘
         │
         ├──────────────────┐
         │                  │
┌────────▼────────┐  ┌─────▼─────────┐
│   PostgreSQL    │  │    Worker     │
│   Port: 5432    │  │  (Scheduler)  │
└─────────────────┘  └───────────────┘
```

## ✨ Features

### Core Functionality
- ✅ **Multi-Language Support**: Programs and lessons support multiple languages (Telugu, English, Hindi)
- ✅ **Scheduled Publishing**: Schedule lessons to publish automatically at specific times
- ✅ **Role-Based Access Control**: Admin, Editor, and Viewer roles with different permissions
- ✅ **Asset Management**: Support for multiple asset variants (portrait, landscape, square, banner)
- ✅ **Public Catalog API**: RESTful API for consuming published content
- ✅ **Auto-Publishing**: Programs automatically publish when they have ≥1 published lesson

### Technical Features
- ✅ **Database Constraints**: Comprehensive constraints and indexes for data integrity
- ✅ **Concurrency-Safe Worker**: Row-level locking for safe concurrent publishing
- ✅ **Cursor-Based Pagination**: Efficient pagination for catalog API
- ✅ **Cache Headers**: Proper caching for public catalog endpoints
- ✅ **Health Check Endpoint**: Database connectivity monitoring
- ✅ **Structured Logging**: Request correlation IDs and structured logs

## 🚀 Quick Start

### Prerequisites
- **Node.js** 18 or higher
- **Docker** (for PostgreSQL)

### One-Command Launch

```bash
node Task.js
```

This will:
1. Install all dependencies
2. Start PostgreSQL in Docker
3. Run database migrations
4. Seed sample data
5. Start backend API server
6. Start background worker
7. Start frontend development server

### Access the Application

After running `node Task.js`, you'll see:

```
🚀 CMS Catalog System Running

Local URLs:
  Frontend:  http://localhost:5173
  API:       http://localhost:5000
  Health:    http://localhost:5000/health

Test Credentials:
  Admin:  admin@cms.com / admin123
  Editor: editor@cms.com / editor123
  Viewer: viewer@cms.com / viewer123
```

## 📚 Demo Flow

### 1. Login as Editor
- Navigate to http://localhost:5173
- Click "Editor" quick login button
- You'll be redirected to the programs list

### 2. Explore Programs
- View the 2 pre-seeded programs:
  - **Complete Telugu Language Course** (Multi-language: Telugu, English, Hindi)
  - **Data Science Fundamentals** (English only)

### 3. View Program Details
- Click on a program to see:
  - Program information and assets
  - Terms and lessons
  - Lesson statuses (draft, scheduled, published, archived)

### 4. Scheduled Publishing Demo
- One lesson is scheduled to publish **2 minutes** after seeding
- Watch the worker automatically publish it
- The lesson status will change from "scheduled" to "published"
- The program will auto-publish if it wasn't already published

### 5. Manual Publishing
- Click "Publish Now" on a draft lesson
- Click "Schedule" to schedule a lesson for future publishing
- Click "Archive" to archive a published lesson

### 6. Public Catalog API
- Access the public catalog at:
  - `GET http://localhost:5000/api/catalog/programs`
  - `GET http://localhost:5000/api/catalog/programs/:id`
  - `GET http://localhost:5000/api/catalog/lessons/:id`
- Only published content is returned
- Supports filtering by language and topic
- Includes cursor-based pagination

## 🗄️ Database Schema

### Core Entities

#### Programs
- Multi-language support
- Status: draft, published, archived
- Auto-publishes when ≥1 lesson is published

#### Terms
- Belongs to a program
- Unique term number per program

#### Lessons
- Belongs to a term
- Content types: video, article
- Multi-language content URLs
- Subtitle support
- Publishing workflow: draft → scheduled → published → archived

#### Assets
- **Program Assets**: Posters (portrait, landscape, square, banner)
- **Lesson Assets**: Thumbnails (portrait, landscape, square, banner)
- Normalized tables with uniqueness constraints

### Key Constraints
- ✅ Unique `(program_id, term_number)`
- ✅ Unique `(term_id, lesson_number)`
- ✅ Unique topic names
- ✅ Primary language must be in available languages
- ✅ Scheduled lessons must have `publish_at`
- ✅ Published lessons must have `published_at`
- ✅ Video lessons must have `duration_ms`

### Indexes
- `lesson(status, publish_at)` - For worker queries
- `lesson(term_id, lesson_number)` - For lesson lookups
- `program(status, language_primary, published_at)` - For catalog queries
- Asset lookup indexes for performance

## 🔐 Authentication & Authorization

### Roles

| Role   | Permissions |
|--------|-------------|
| Admin  | Everything + manage users |
| Editor | Manage programs/terms/lessons, publish/schedule/archive |
| Viewer | Read-only access to CMS |

### API Protection
- All CMS endpoints require authentication
- Role-based authorization enforced at API level
- JWT tokens with 7-day expiration

## 📡 API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login
- `GET /api/auth/me` - Get current user

### CMS API (Protected)
- `GET /api/cms/programs` - List programs (with filters)
- `GET /api/cms/programs/:id` - Get program details
- `POST /api/cms/programs` - Create program
- `PUT /api/cms/programs/:id` - Update program
- `DELETE /api/cms/programs/:id` - Delete program
- `POST /api/cms/programs/:id/assets` - Add program asset
- `POST /api/cms/programs/:programId/terms` - Create term
- `POST /api/cms/terms/:termId/lessons` - Create lesson
- `PUT /api/cms/lessons/:id` - Update lesson
- `POST /api/cms/lessons/:id/publish` - Publish lesson now
- `POST /api/cms/lessons/:id/schedule` - Schedule lesson
- `POST /api/cms/lessons/:id/archive` - Archive lesson
- `POST /api/cms/lessons/:id/assets` - Add lesson asset

### Public Catalog API
- `GET /api/catalog/programs?language=&topic=&limit=&cursor=` - List published programs
- `GET /api/catalog/programs/:id` - Get published program with lessons
- `GET /api/catalog/lessons/:id` - Get published lesson
- `GET /api/catalog/topics` - Get all topics

### Health Check
- `GET /health` - Health check with DB connectivity

## 🤖 Background Worker

The worker runs every minute (configurable) and:

1. Finds lessons with `status='scheduled' AND publish_at <= now()`
2. Uses `FOR UPDATE SKIP LOCKED` for concurrency safety
3. Updates lesson status to 'published' and sets `published_at`
4. Auto-publishes parent program if needed
5. Logs all publishing activities

### Concurrency Safety
- Row-level locking prevents duplicate publishing
- Idempotent: re-running doesn't change timestamps
- Transaction-based for data consistency

## 🐳 Docker Compose

Run the entire stack with Docker:

```bash
docker compose up --build
```

This starts:
- PostgreSQL database
- Backend API server
- Background worker
- Frontend web server (Nginx)

Access at:
- Frontend: http://localhost:5173
- API: http://localhost:5000

## 📦 Project Structure

```
cms-catalog-system/
├── backend/
│   ├── config/
│   │   └── database.js          # PostgreSQL connection
│   ├── middleware/
│   │   └── auth.js               # JWT authentication
│   ├── migrations/
│   │   ├── 001_initial_schema.sql
│   │   └── run.js                # Migration runner
│   ├── routes/
│   │   ├── auth.js               # Auth endpoints
│   │   ├── cms.js                # CMS endpoints
│   │   ├── lessons.js            # Lesson management
│   │   └── catalog.js            # Public catalog
│   ├── utils/
│   │   └── logger.js             # Winston logger
│   ├── server.js                 # Express server
│   ├── worker.js                 # Scheduled publishing
│   └── seed.js                   # Database seeding
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   └── Layout.jsx
│   │   ├── context/
│   │   │   └── AuthContext.jsx
│   │   ├── pages/
│   │   │   ├── Login.jsx
│   │   │   ├── Programs.jsx
│   │   │   └── ProgramDetail.jsx
│   │   ├── utils/
│   │   │   └── api.js
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
├── docker-compose.yml
├── Dockerfile.api
├── Dockerfile.worker
├── Task.py                       # Python launcher
├── package.json
└── README.md
```

## 🎨 Frontend Features

### Modern UI/UX
- ✨ **3D Animations**: Card hover effects with 3D transforms
- 🌈 **Glassmorphism**: Modern glass-effect cards with backdrop blur
- 🎭 **Dark Theme**: Professional dark color scheme
- 🌊 **Animated Background**: Floating particles and gradient animations
- 📱 **Responsive Design**: Mobile-friendly layouts

### Components
- **Login Page**: Quick login buttons for demo credentials
- **Programs List**: Grid layout with filters (status, language, topic)
- **Program Detail**: Full program view with terms and lessons
- **Lesson Management**: Publish, schedule, and archive actions
- **Asset Preview**: Display program posters and lesson thumbnails

## 🧪 Sample Data

The seed script creates:

### Programs
1. **Complete Telugu Language Course**
   - Languages: Telugu (primary), English, Hindi
   - Topic: Language Learning
   - 1 Term with 3 lessons (2 published, 1 scheduled)

2. **Data Science Fundamentals**
   - Language: English
   - Topics: Technology, Mathematics
   - 1 Term with 3 lessons (2 published, 1 draft)

### Users
- **Admin**: admin@cms.com / admin123
- **Editor**: editor@cms.com / editor123
- **Viewer**: viewer@cms.com / viewer123

### Scheduled Lesson
- One lesson scheduled to publish **2 minutes** after seeding
- Demonstrates automatic publishing workflow

## 🔧 Configuration

### Environment Variables

```env
# Server
NODE_ENV=development
PORT=5000

# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=cms_catalog
DB_USER=postgres
DB_PASSWORD=postgres

# JWT
JWT_SECRET=your-super-secret-jwt-key-change-in-production-12345

# Worker
WORKER_INTERVAL_MS=60000

# CORS
CORS_ORIGIN=http://localhost:5173
```

## 📝 Development

### Run Migrations
```bash
npm run migrate
```

### Seed Database
```bash
npm run seed
```

### Start API Server
```bash
npm run start
# or for development with auto-reload
npm run dev:api
```

### Start Worker
```bash
npm run worker
# or for development
npm run dev:worker
```

### Start Frontend
```bash
cd frontend
npm run dev
```

## 🚢 Deployment

### Docker Compose (Recommended)
```bash
docker compose up --build -d
```

### File uploads

The project supports two upload modes for assets:

- Local multipart uploads (development): the backend exposes `/api/uploads/local` which accepts `multipart/form-data` and saves files to the repository `uploads/` folder. Uploaded files are served at `/uploads/<filename>` by the API server.
- S3 presigned uploads (production): when AWS credentials and `S3_BUCKET` are provided, the backend returns a presigned PUT URL and a `publicUrl` pointing to the S3 object.

Verification (local)

1. Start the API server (make sure you are authenticated as an Editor or Admin):

```bash
npm run dev:api
```

2. Request a presign (local fallback) and upload a file using `curl` (replace `TOKEN` with a valid JWT):

```bash
TOKEN=<your_jwt>
# Request presign (returns uploadUrl; local fallback returns "/api/uploads/local")
curl -s -X POST http://localhost:5000/api/uploads/presign \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"filename":"test.png","contentType":"image/png"}' | jq

# If uploadUrl is "/api/uploads/local" then upload with multipart:
curl -s -X POST http://localhost:5000/api/uploads/local \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@./test.png" | jq

# Response will include a `url` like: http://localhost:5000/uploads/<filename>
# Open that URL in your browser to confirm the file is served.
```

Verification (S3 presign)

1. Add the following environment variables to your `.env` (or environment) to enable S3 presign support:

```env
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
AWS_REGION=us-east-1
S3_BUCKET=your-bucket-name
```

2. Restart the API server and call the same `/api/uploads/presign` endpoint. The response will contain `uploadUrl` (a presigned PUT URL) and `publicUrl` (the expected S3 object URL). The frontend will upload the file via PUT to `uploadUrl` and then store/consume `publicUrl` as the asset URL.

Notes

- Local uploads require authentication (the `/api/uploads/*` endpoints are protected). When testing from the UI, the app sends the stored JWT automatically.
- The uploads directory used by the server is `<repo-root>/uploads`. It is created automatically by the server if missing.
- Uploaded files served from `/uploads` are not private — this is intended for local development only. For production use, prefer S3 with proper bucket policies.


This project supports asset uploads in two modes:

- **S3 presigned uploads**: set the following env vars in your deployment: `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `S3_BUCKET`. The server endpoint `POST /api/uploads/presign` returns a presigned PUT URL and a `publicUrl` to use for assets.

- **Local uploads (development)**: if the AWS env vars are not set the server accepts multipart uploads at `POST /api/uploads/local` and serves uploaded files at `/uploads/<filename>`.

Frontend upload flow: when you choose a file in Program or Lesson editors the frontend requests a presign; if S3 is configured it uploads directly to S3, otherwise it posts the file to the local upload endpoint and uses the returned public URL for assets.

### Manual Deployment
1. Setup PostgreSQL database
2. Update `.env` with production values
3. Run migrations: `npm run migrate`
4. Run seed (optional): `npm run seed`
5. Build frontend: `cd frontend && npm run build`
6. Start services:
   - API: `npm start`
   - Worker: `npm run worker`
   - Frontend: Serve `frontend/dist` with Nginx/Apache

## 🔍 Monitoring

### Health Check
```bash
curl http://localhost:5000/health
```

Response:
```json
{
  "status": "OK",
  "timestamp": "2026-01-11T15:41:12.000Z",
  "database": "connected",
  "uptime": 123.456
}
```

### Logs
- Structured JSON logs with Winston
- Request correlation IDs
- Error stack traces in development

## 🎯 Key Design Decisions

### 1. Normalized Asset Tables
- **Choice**: Separate tables for program_assets and lesson_assets
- **Rationale**: Better data integrity, easier querying, database-level uniqueness
- **Tradeoff**: More joins vs. simpler JSON columns

### 2. Cursor-Based Pagination
- **Choice**: Use `published_at` timestamp as cursor
- **Rationale**: Consistent ordering, efficient for large datasets
- **Tradeoff**: More complex than offset pagination

### 3. Auto-Publish Programs
- **Choice**: Programs auto-publish when first lesson is published
- **Rationale**: Simplifies workflow, ensures programs are visible
- **Tradeoff**: Less manual control

### 4. Row-Level Locking
- **Choice**: `FOR UPDATE SKIP LOCKED` in worker
- **Rationale**: Prevents duplicate publishing in concurrent workers
- **Tradeoff**: Slightly more complex queries

## 🐛 Troubleshooting

### Database Connection Failed
```bash
# Check if PostgreSQL is running
docker ps | grep cms_postgres

# Restart database
docker restart cms_postgres
```

### Port Already in Use
```bash
# Kill process on port 5000
# Windows
netstat -ano | findstr :5000
taskkill /PID <PID> /F

# Linux/Mac
lsof -ti:5000 | xargs kill -9
```

### Frontend Not Loading
```bash
# Clear node_modules and reinstall
cd frontend
rm -rf node_modules package-lock.json
npm install
npm run dev
```

## 📄 License

MIT License - Feel free to use this project for learning and development.

## 👨‍💻 Author

Built with ❤️ for the CMS Catalog System assignment.

---

**Note**: This is a demonstration project showcasing full-stack development with Node.js, Express, React, PostgreSQL, and Docker. The implementation follows production-grade patterns including proper error handling, validation, authentication, authorization, database constraints, indexes, and concurrency safety.
>>>>>>> a56c487 (Initial project upload)
