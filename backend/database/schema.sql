-- AlgoMentor AI - Database Schema (Supabase / PostgreSQL)

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- User Profiles
CREATE TABLE IF NOT EXISTS profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email TEXT UNIQUE,
    full_name TEXT,
    xp INTEGER DEFAULT 0,
    streak_days INTEGER DEFAULT 0,
    last_active TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Topic Mastery & Progress
CREATE TABLE IF NOT EXISTS topic_progress (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    topic_id TEXT NOT NULL,
    topic_name TEXT NOT NULL,
    mastery_score INTEGER DEFAULT 0 CHECK (mastery_score >= 0 AND mastery_score <= 100),
    problems_solved INTEGER DEFAULT 0,
    predictions_attempted INTEGER DEFAULT 0,
    predictions_correct INTEGER DEFAULT 0,
    last_practiced TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, topic_id)
);

-- Prediction Attempts (Tracking "What Happens Next?" Mode)
CREATE TABLE IF NOT EXISTS prediction_attempts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    algorithm_id TEXT NOT NULL,
    step_number INTEGER NOT NULL,
    question TEXT NOT NULL,
    user_answer TEXT NOT NULL,
    correct_answer TEXT NOT NULL,
    is_correct BOOLEAN NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Spaced Revision Items (Review Today)
CREATE TABLE IF NOT EXISTS revision_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    concept_key TEXT NOT NULL,
    concept_title TEXT NOT NULL,
    topic_id TEXT NOT NULL,
    difficulty TEXT CHECK (difficulty IN ('easy', 'good', 'hard')),
    repetition_interval_days INTEGER DEFAULT 1,
    next_review_due TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, concept_key)
);

-- Achievements & Badges
CREATE TABLE IF NOT EXISTS achievements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    badge_key TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    unlocked_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, badge_key)
);

-- Row Level Security (RLS)
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE topic_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE prediction_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE revision_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE achievements ENABLE ROW LEVEL SECURITY;

-- Allow public read/write in demo mode or auth users
CREATE POLICY "Allow individual read access" ON profiles FOR SELECT USING (true);
CREATE POLICY "Allow individual update" ON profiles FOR ALL USING (true);
CREATE POLICY "Allow topic progress all" ON topic_progress FOR ALL USING (true);
CREATE POLICY "Allow prediction attempts all" ON prediction_attempts FOR ALL USING (true);
CREATE POLICY "Allow revision items all" ON revision_items FOR ALL USING (true);
CREATE POLICY "Allow achievements all" ON achievements FOR ALL USING (true);

-- ============================================================
-- NLP + RAG Knowledge & Mistake Memory (pgvector)
-- ============================================================
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS dsa_knowledge (
    id TEXT PRIMARY KEY,
    topic TEXT NOT NULL,
    subtopic TEXT NOT NULL,
    difficulty TEXT NOT NULL,
    pattern TEXT NOT NULL,
    language TEXT DEFAULT 'all',
    source TEXT DEFAULT 'algomentor-curated',
    content TEXT NOT NULL,
    embedding vector(384),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS mistake_memory (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id TEXT NOT NULL,
    topic TEXT NOT NULL,
    error_type TEXT NOT NULL,
    pattern TEXT,
    difficulty TEXT DEFAULT 'medium',
    attempt_count INTEGER DEFAULT 1,
    success BOOLEAN DEFAULT FALSE,
    hint_level_used INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE dsa_knowledge ENABLE ROW LEVEL SECURITY;
ALTER TABLE mistake_memory ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow dsa_knowledge read" ON dsa_knowledge FOR SELECT USING (true);
CREATE POLICY "Allow mistake_memory all" ON mistake_memory FOR ALL USING (true);

-- pgvector similarity search RPC
CREATE OR REPLACE FUNCTION match_dsa_knowledge (
    query_embedding vector(384),
    match_count int DEFAULT 3
) RETURNS TABLE (
    id text,
    topic text,
    subtopic text,
    difficulty text,
    pattern text,
    content text,
    similarity float
) LANGUAGE sql STABLE AS $$
    SELECT
        k.id,
        k.topic,
        k.subtopic,
        k.difficulty,
        k.pattern,
        k.content,
        1 - (k.embedding <=> query_embedding) AS similarity
    FROM dsa_knowledge k
    WHERE k.embedding IS NOT NULL
    ORDER BY k.embedding <=> query_embedding
    LIMIT match_count;
$$;
