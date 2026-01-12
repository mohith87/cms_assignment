-- Migration: Initial Schema
-- Description: Creates all tables with constraints and indexes

-- Drop existing objects (for idempotent migrations)
DROP TABLE IF EXISTS lesson_assets CASCADE;
DROP TABLE IF EXISTS lessons CASCADE;
DROP TABLE IF EXISTS terms CASCADE;
DROP TABLE IF EXISTS program_assets CASCADE;
DROP TABLE IF EXISTS program_topics CASCADE;
DROP TABLE IF EXISTS topics CASCADE;
DROP TABLE IF EXISTS programs CASCADE;
DROP TABLE IF EXISTS users CASCADE;

DROP TYPE IF EXISTS user_role CASCADE;
DROP TYPE IF EXISTS asset_type_lesson CASCADE;
DROP TYPE IF EXISTS asset_type_program CASCADE;
DROP TYPE IF EXISTS asset_variant CASCADE;
DROP TYPE IF EXISTS content_type CASCADE;
DROP TYPE IF EXISTS lesson_status CASCADE;
DROP TYPE IF EXISTS program_status CASCADE;

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create ENUM types
CREATE TYPE program_status AS ENUM ('draft', 'published', 'archived');
CREATE TYPE lesson_status AS ENUM ('draft', 'scheduled', 'published', 'archived');
CREATE TYPE content_type AS ENUM ('video', 'article');
CREATE TYPE asset_variant AS ENUM ('portrait', 'landscape', 'square', 'banner');
CREATE TYPE asset_type_program AS ENUM ('poster');
CREATE TYPE asset_type_lesson AS ENUM ('thumbnail', 'subtitle');
CREATE TYPE user_role AS ENUM ('admin', 'editor', 'viewer');

-- Users table (for authentication)
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  role user_role NOT NULL DEFAULT 'viewer',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Topics table
CREATE TABLE topics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) UNIQUE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Programs table
CREATE TABLE programs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title VARCHAR(500) NOT NULL,
  description TEXT,
  language_primary VARCHAR(10) NOT NULL,
  languages_available TEXT[] NOT NULL,
  status program_status NOT NULL DEFAULT 'draft',
  published_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT check_primary_in_available CHECK (language_primary = ANY(languages_available))
);

-- Program-Topic junction table (many-to-many)
CREATE TABLE program_topics (
  program_id UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  topic_id UUID NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  PRIMARY KEY (program_id, topic_id)
);

-- Program assets table (normalized approach)
CREATE TABLE program_assets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  program_id UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  language VARCHAR(10) NOT NULL,
  variant asset_variant NOT NULL,
  asset_type asset_type_program NOT NULL,
  url TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT unique_program_asset UNIQUE (program_id, language, variant, asset_type)
);

-- Terms table
CREATE TABLE terms (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  program_id UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  term_number INTEGER NOT NULL,
  title VARCHAR(500),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT unique_program_term UNIQUE (program_id, term_number),
  CONSTRAINT check_term_number_positive CHECK (term_number > 0)
);

-- Lessons table
CREATE TABLE lessons (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  term_id UUID NOT NULL REFERENCES terms(id) ON DELETE CASCADE,
  lesson_number INTEGER NOT NULL,
  title VARCHAR(500) NOT NULL,
  content_type content_type NOT NULL,
  duration_ms INTEGER,
  is_paid BOOLEAN NOT NULL DEFAULT false,
  content_language_primary VARCHAR(10) NOT NULL,
  content_languages_available TEXT[] NOT NULL,
  content_urls_by_language JSONB NOT NULL,
  subtitle_languages TEXT[],
  subtitle_urls_by_language JSONB,
  status lesson_status NOT NULL DEFAULT 'draft',
  publish_at TIMESTAMP WITH TIME ZONE,
  published_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT unique_term_lesson UNIQUE (term_id, lesson_number),
  CONSTRAINT check_lesson_number_positive CHECK (lesson_number > 0),
  CONSTRAINT check_video_duration CHECK (content_type != 'video' OR duration_ms IS NOT NULL),
  CONSTRAINT check_scheduled_publish_at CHECK (status != 'scheduled' OR publish_at IS NOT NULL),
  CONSTRAINT check_published_published_at CHECK (status != 'published' OR published_at IS NOT NULL),
  CONSTRAINT check_content_primary_in_available CHECK (content_language_primary = ANY(content_languages_available))
);

-- Lesson assets table (normalized approach)
CREATE TABLE lesson_assets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lesson_id UUID NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  language VARCHAR(10) NOT NULL,
  variant asset_variant NOT NULL,
  asset_type asset_type_lesson NOT NULL,
  url TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT unique_lesson_asset UNIQUE (lesson_id, language, variant, asset_type)
);

-- Create indexes for performance
CREATE INDEX idx_programs_status_language_published ON programs(status, language_primary, published_at DESC);
CREATE INDEX idx_programs_status ON programs(status);
CREATE INDEX idx_programs_published_at ON programs(published_at DESC) WHERE status = 'published';

CREATE INDEX idx_program_topics_program ON program_topics(program_id);
CREATE INDEX idx_program_topics_topic ON program_topics(topic_id);

CREATE INDEX idx_program_assets_program ON program_assets(program_id);
CREATE INDEX idx_program_assets_lookup ON program_assets(program_id, language, variant);

CREATE INDEX idx_terms_program ON terms(program_id);
CREATE INDEX idx_terms_program_number ON terms(program_id, term_number);

CREATE INDEX idx_lessons_term ON lessons(term_id);
CREATE INDEX idx_lessons_term_number ON lessons(term_id, lesson_number);
CREATE INDEX idx_lessons_status_publish ON lessons(status, publish_at) WHERE status = 'scheduled';
CREATE INDEX idx_lessons_status ON lessons(status);

CREATE INDEX idx_lesson_assets_lesson ON lesson_assets(lesson_id);
CREATE INDEX idx_lesson_assets_lookup ON lesson_assets(lesson_id, language, variant);

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply updated_at triggers
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_programs_updated_at BEFORE UPDATE ON programs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_lessons_updated_at BEFORE UPDATE ON lessons
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
