CREATE TABLE IF NOT EXISTS feedback (
    id UUID PRIMARY KEY,
    answer_id UUID NOT NULL UNIQUE,
    user_id TEXT NOT NULL,
    question_set_id TEXT,
    question_id TEXT,
    status TEXT NOT NULL DEFAULT 'completed',
    score INTEGER,
    summary TEXT NOT NULL,
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS feedback_user_id_created_at_idx
    ON feedback(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS feedback_question_set_id_idx
    ON feedback(question_set_id);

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
