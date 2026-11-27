-- AlgoMentor AI - Phase 2 Personalization & Learning Schema Migration
-- Migration 02: Mistake Memory, User Attempts, Topic & Pattern Mastery

-- 1. Student Submission Attempts Table
CREATE TABLE IF NOT EXISTS user_attempts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id TEXT NOT NULL DEFAULT 'demo-user',
    problem_id TEXT NOT NULL,
    problem_title TEXT DEFAULT '',
    language TEXT NOT NULL,
    code TEXT NOT NULL,
    status TEXT NOT NULL, -- 'passed', 'wrong_answer', 'compilation_error', 'runtime_error', 'timeout'
    tests_passed INTEGER NOT NULL DEFAULT 0,
    tests_total INTEGER NOT NULL DEFAULT 0,
    estimated_time TEXT DEFAULT 'Unknown',
    estimated_space TEXT DEFAULT 'Unknown',
    pattern TEXT,
    topic TEXT,
    error_category TEXT,
    hints_used INTEGER DEFAULT 0,
    solve_time_seconds INTEGER DEFAULT 0,
    review_score INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for fast user attempt lookups
CREATE INDEX IF NOT EXISTS idx_user_attempts_user_problem ON user_attempts(user_id, problem_id);
CREATE INDEX IF NOT EXISTS idx_user_attempts_created ON user_attempts(user_id, created_at DESC);

-- 2. Enhanced Mistake Memory Table
CREATE TABLE IF NOT EXISTS mistake_memory (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id TEXT NOT NULL DEFAULT 'demo-user',
    mistake_key TEXT NOT NULL, -- e.g. 'boundary_handling', 'off_by_one', 'wrong_base_case'
    topic TEXT NOT NULL,
    pattern TEXT,
    error_category TEXT,
    occurrence_count INTEGER DEFAULT 1,
    recent_count INTEGER DEFAULT 1,
    severity TEXT DEFAULT 'low' CHECK (severity IN ('low', 'medium', 'high')),
    trend TEXT DEFAULT 'new' CHECK (trend IN ('new', 'recurring', 'improving', 'chronic')),
    last_context TEXT,
    remedy TEXT,
    first_seen_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_seen_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, mistake_key, topic)
);

CREATE INDEX IF NOT EXISTS idx_mistake_memory_user ON mistake_memory(user_id, severity, trend);

-- 3. Topic Mastery Table (with Confidence & Hint-tracking)
CREATE TABLE IF NOT EXISTS topic_mastery (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id TEXT NOT NULL DEFAULT 'demo-user',
    topic TEXT NOT NULL,
    mastery_score DOUBLE PRECISION DEFAULT 0.0 CHECK (mastery_score >= 0.0 AND mastery_score <= 100.0),
    attempts_count INTEGER DEFAULT 0,
    independent_solves INTEGER DEFAULT 0,
    hinted_solves INTEGER DEFAULT 0,
    confidence_level TEXT DEFAULT 'not_assessed' CHECK (confidence_level IN ('not_assessed', 'low', 'medium', 'high')),
    last_assessed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, topic)
);

CREATE INDEX IF NOT EXISTS idx_topic_mastery_user ON topic_mastery(user_id);

-- 4. Pattern Mastery Table
CREATE TABLE IF NOT EXISTS pattern_mastery (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id TEXT NOT NULL DEFAULT 'demo-user',
    pattern TEXT NOT NULL,
    mastery_score DOUBLE PRECISION DEFAULT 0.0 CHECK (mastery_score >= 0.0 AND mastery_score <= 100.0),
    attempts_count INTEGER DEFAULT 0,
    confidence_level TEXT DEFAULT 'not_assessed' CHECK (confidence_level IN ('not_assessed', 'low', 'medium', 'high')),
    last_assessed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, pattern)
);

CREATE INDEX IF NOT EXISTS idx_pattern_mastery_user ON pattern_mastery(user_id);

-- 5. Row Level Security Policies
ALTER TABLE user_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE mistake_memory ENABLE ROW LEVEL SECURITY;
ALTER TABLE topic_mastery ENABLE ROW LEVEL SECURITY;
ALTER TABLE pattern_mastery ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow user_attempts all" ON user_attempts FOR ALL USING (true);
CREATE POLICY "Allow mistake_memory all" ON mistake_memory FOR ALL USING (true);
CREATE POLICY "Allow topic_mastery all" ON topic_mastery FOR ALL USING (true);
CREATE POLICY "Allow pattern_mastery all" ON pattern_mastery FOR ALL USING (true);
