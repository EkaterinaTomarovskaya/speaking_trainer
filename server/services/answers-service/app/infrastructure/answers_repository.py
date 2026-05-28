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


def create_answer(
    *,
    answer_id: UUID,
    user_id: str,
    question_set_id: str,
    question_id: str | None,
    audio_object_key: str,
    audio_content_type: str,
    audio_size_bytes: int,
    transcription: str,
) -> dict:
    settings = get_settings()
    transcription = transcription.strip()
    has_transcription = bool(transcription)
    status = "transcribed" if has_transcription else "uploaded"
    transcription_status = "completed" if has_transcription else "pending"
    with get_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                INSERT INTO answers (
                    id,
                    user_id,
                    question_set_id,
                    question_id,
                    audio_object_key,
                    audio_content_type,
                    audio_size_bytes,
                    transcription,
                    transcription_status,
                    status,
                    transcribed_at
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, CASE WHEN %s THEN now() ELSE NULL END)
                RETURNING
                    id,
                    user_id,
                    question_set_id,
                    question_id,
                    audio_object_key,
                    audio_content_type,
                    audio_size_bytes,
                    transcription,
                    transcription_status,
                    transcription_error,
                    status,
                    created_at,
                    transcribed_at
                """,
                (
                    answer_id,
                    user_id,
                    question_set_id,
                    question_id,
                    audio_object_key,
                    audio_content_type,
                    audio_size_bytes,
                    transcription,
                    transcription_status,
                    status,
                    has_transcription,
                ),
            )
            answer = cursor.fetchone()

            payload = {
                "event_type": "answer.uploaded",
                "answer_id": str(answer["id"]),
                "user_id": answer["user_id"],
                "question_set_id": answer["question_set_id"],
                "question_id": answer["question_id"],
                "audio_object_key": answer["audio_object_key"],
                "created_at": answer["created_at"].isoformat(),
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
                VALUES (%s, %s, 'answer', %s, %s, %s, %s)
                """,
                (
                    uuid4(),
                    "answer.uploaded",
                    answer["id"],
                    settings.kafka_answer_uploaded_topic,
                    str(answer["id"]),
                    Jsonb(payload),
                ),
            )
            if has_transcription:
                _insert_answer_transcribed_event(cursor, answer, settings.kafka_answer_transcribed_topic)
            return answer


def get_answer(answer_id: UUID) -> dict | None:
    with get_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT
                    id,
                    user_id,
                    question_set_id,
                    question_id,
                    audio_object_key,
                    audio_content_type,
                    audio_size_bytes,
                    transcription,
                    transcription_status,
                    transcription_error,
                    status,
                    created_at,
                    transcribed_at
                FROM answers
                WHERE id = %s
                """,
                (answer_id,),
            )
            return cursor.fetchone()


def update_answer_transcription(answer_id: UUID, transcription: str) -> dict | None:
    settings = get_settings()
    transcription = transcription.strip()
    if not transcription:
        raise ValueError("Transcription cannot be empty")

    with get_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                UPDATE answers
                SET transcription = %s,
                    transcription_status = 'completed',
                    transcription_error = NULL,
                    status = 'transcribed',
                    transcribed_at = now()
                WHERE id = %s
                RETURNING
                    id,
                    user_id,
                    question_set_id,
                    question_id,
                    audio_object_key,
                    audio_content_type,
                    audio_size_bytes,
                    transcription,
                    transcription_status,
                    transcription_error,
                    status,
                    created_at,
                    transcribed_at
                """,
                (transcription, answer_id),
            )
            answer = cursor.fetchone()
            if answer is None:
                return None

            _insert_answer_transcribed_event(cursor, answer, settings.kafka_answer_transcribed_topic)
            return answer


def mark_answer_transcription_failed(answer_id: UUID, error: str) -> dict | None:
    with get_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                UPDATE answers
                SET transcription_status = 'failed',
                    transcription_error = %s,
                    status = 'transcription_failed'
                WHERE id = %s
                RETURNING
                    id,
                    user_id,
                    question_set_id,
                    question_id,
                    audio_object_key,
                    audio_content_type,
                    audio_size_bytes,
                    transcription,
                    transcription_status,
                    transcription_error,
                    status,
                    created_at,
                    transcribed_at
                """,
                (error[:1000], answer_id),
            )
            return cursor.fetchone()


def _insert_answer_transcribed_event(cursor, answer: dict, topic: str) -> None:
    payload = {
        "event_type": "answer.transcribed",
        "answer_id": str(answer["id"]),
        "user_id": answer["user_id"],
        "question_set_id": answer["question_set_id"],
        "question_id": answer["question_id"],
        "transcribed_at": (
            answer["transcribed_at"].isoformat()
            if answer.get("transcribed_at") is not None
            else None
        ),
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
        VALUES (%s, %s, 'answer', %s, %s, %s, %s)
        """,
        (
            uuid4(),
            "answer.transcribed",
            answer["id"],
            topic,
            str(answer["id"]),
            Jsonb(payload),
        ),
    )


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
