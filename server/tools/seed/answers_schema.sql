\connect speaking_admin

SELECT 'CREATE DATABASE answers_db'
WHERE NOT EXISTS (
    SELECT FROM pg_database WHERE datname = 'answers_db'
)
\gexec

\connect answers_db

CREATE TABLE IF NOT EXISTS answers (
    id UUID PRIMARY KEY,
    user_id TEXT NOT NULL,
    question_set_id TEXT NOT NULL,
    question_id TEXT,
    audio_object_key TEXT NOT NULL UNIQUE,
    audio_content_type TEXT NOT NULL,
    audio_size_bytes BIGINT NOT NULL CHECK (audio_size_bytes >= 0),
    transcription TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'uploaded',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS answers_user_id_created_at_idx
    ON answers(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS answers_question_set_id_idx
    ON answers(question_set_id);
