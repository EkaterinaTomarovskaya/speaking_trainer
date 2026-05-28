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
    transcription_status TEXT NOT NULL DEFAULT 'pending',
    transcription_error TEXT,
    status TEXT NOT NULL DEFAULT 'uploaded',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    transcribed_at TIMESTAMPTZ
);

ALTER TABLE answers ADD COLUMN IF NOT EXISTS transcription_status TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE answers ADD COLUMN IF NOT EXISTS transcription_error TEXT;
ALTER TABLE answers ADD COLUMN IF NOT EXISTS transcribed_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS answers_user_id_created_at_idx
    ON answers(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS answers_question_set_id_idx
    ON answers(question_set_id);

CREATE TABLE IF NOT EXISTS outbox_events (
    id UUID PRIMARY KEY,
    event_type TEXT NOT NULL,
    aggregate_type TEXT NOT NULL,
    aggregate_id UUID NOT NULL,
    topic TEXT NOT NULL,
    message_key TEXT NOT NULL,
    payload JSONB NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    last_error TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    published_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS outbox_events_unpublished_idx
    ON outbox_events(created_at)
    WHERE published_at IS NULL;

CREATE INDEX IF NOT EXISTS outbox_events_aggregate_idx
    ON outbox_events(aggregate_type, aggregate_id);
