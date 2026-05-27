from uuid import UUID, uuid4

import psycopg
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

from app.settings import get_settings


def get_connection():
    return psycopg.connect(get_settings().database_url, row_factory=dict_row)


def check_database() -> None:
    with get_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()


def get_feedback_by_answer_id(answer_id: UUID) -> dict | None:
    with get_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT
                    id,
                    answer_id,
                    user_id,
                    question_set_id,
                    question_id,
                    status,
                    score,
                    summary,
                    details,
                    created_at,
                    updated_at
                FROM feedback
                WHERE answer_id = %s
                """,
                (answer_id,),
            )
            return cursor.fetchone()


def create_stub_feedback_for_answer(event: dict) -> dict:
    settings = get_settings()
    answer_id = UUID(event["answer_id"])

    with get_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT
                    id,
                    answer_id,
                    user_id,
                    question_set_id,
                    question_id,
                    status,
                    score,
                    summary,
                    details,
                    created_at,
                    updated_at
                FROM feedback
                WHERE answer_id = %s
                """,
                (answer_id,),
            )
            existing_feedback = cursor.fetchone()
            if existing_feedback is not None:
                return existing_feedback

            feedback_id = uuid4()
            details = {
                "mode": "stub",
                "source_event": event.get("event_type"),
                "audio_object_key": event.get("audio_object_key"),
                "note": "Real AI analysis is not connected yet.",
            }

            cursor.execute(
                """
                INSERT INTO feedback (
                    id,
                    answer_id,
                    user_id,
                    question_set_id,
                    question_id,
                    status,
                    score,
                    summary,
                    details
                )
                VALUES (%s, %s, %s, %s, %s, 'completed', NULL, %s, %s)
                RETURNING
                    id,
                    answer_id,
                    user_id,
                    question_set_id,
                    question_id,
                    status,
                    score,
                    summary,
                    details,
                    created_at,
                    updated_at
                """,
                (
                    feedback_id,
                    answer_id,
                    event["user_id"],
                    event.get("question_set_id"),
                    event.get("question_id"),
                    "Stub feedback generated locally. Real AI analysis is not connected yet.",
                    Jsonb(details),
                ),
            )
            feedback = cursor.fetchone()

            payload = {
                "event_type": "feedback.created",
                "answer_id": str(feedback["answer_id"]),
                "feedback_id": str(feedback["id"]),
                "status": feedback["status"],
                "created_at": feedback["created_at"].isoformat(),
            }
            cursor.execute(
                """
                INSERT INTO outbox_events (
                    id,
                    event_type,
                    aggregate_type,
                    aggregate_id,
                    topic,
                    message_key,
                    payload
                )
                VALUES (%s, %s, 'feedback', %s, %s, %s, %s)
                """,
                (
                    uuid4(),
                    "feedback.created",
                    feedback["id"],
                    settings.kafka_feedback_created_topic,
                    str(feedback["answer_id"]),
                    Jsonb(payload),
                ),
            )
            return feedback


def fetch_unpublished_outbox_events(limit: int = 20) -> list[dict]:
    with get_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT id, topic, message_key, payload
                FROM outbox_events
                WHERE published_at IS NULL
                ORDER BY created_at
                LIMIT %s
                """,
                (limit,),
            )
            return cursor.fetchall()


def mark_outbox_event_published(event_id: UUID) -> None:
    with get_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                UPDATE outbox_events
                SET published_at = now(),
                    last_error = NULL
                WHERE id = %s
                """,
                (event_id,),
            )


def mark_outbox_event_failed(event_id: UUID, error: str) -> None:
    with get_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                UPDATE outbox_events
                SET attempts = attempts + 1,
                    last_error = %s
                WHERE id = %s
                """,
                (error[:1000], event_id),
            )
