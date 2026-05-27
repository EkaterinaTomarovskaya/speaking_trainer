from uuid import UUID, uuid4

import psycopg
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

from app.application.evaluator import evaluate_answer
from app.domain.criteria import (
    COMMUNICATION_TITLE,
    LANGUAGE_TITLE,
    MAX_COMMUNICATION_SCORE,
    MAX_LANGUAGE_SCORE,
    MAX_ORGANIZATION_SCORE,
    MAX_TOTAL_SCORE,
    ORGANIZATION_TITLE,
)
from app.infrastructure.internal_clients import get_answer_context, get_question_context
from app.settings import get_settings


def get_connection():
    return psycopg.connect(get_settings().database_url, row_factory=dict_row)


def check_database() -> None:
    with get_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()


def get_feedback_by_answer_id(answer_id: UUID) -> dict | None:
    feedback = _find_feedback_row(answer_id)
    if feedback is None:
        return None
    return _to_public_feedback(feedback)


def _find_feedback_row(answer_id: UUID) -> dict | None:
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


def create_feedback_for_answer(event: dict) -> dict:
    settings = get_settings()
    answer_id = UUID(event["answer_id"])
    existing_feedback = _find_feedback_row(answer_id)
    if existing_feedback is not None:
        return _to_public_feedback(existing_feedback)

    answer = get_answer_context(answer_id)
    question = get_question_context(answer.get("question_id") or event.get("question_id"))
    evaluation = evaluate_answer(answer, question)

    with get_connection() as connection:
        with connection.cursor() as cursor:
            feedback_id = uuid4()
            details = {
                "mode": evaluation.mode,
                "source_event": event.get("event_type"),
                "audio_object_key": event.get("audio_object_key"),
                "evaluation": evaluation.payload,
            }
            summary = _build_summary(evaluation.payload)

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
                VALUES (%s, %s, %s, %s, %s, 'completed', %s, %s, %s)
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
                    answer["user_id"],
                    answer.get("question_set_id") or event.get("question_set_id"),
                    answer.get("question_id") or event.get("question_id"),
                    evaluation.payload["total_score"],
                    summary,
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
            return _to_public_feedback(feedback)


def _to_public_feedback(feedback: dict) -> dict:
    details = feedback.get("details") or {}
    evaluation = details.get("evaluation")
    if evaluation:
        return evaluation

    return {
        "answer_id": str(feedback["answer_id"]),
        "question_id": feedback.get("question_id"),
        "question_number": None,
        "question_text": "",
        "transcription": "",
        "total_score": feedback.get("score") or 0,
        "max_score": MAX_TOTAL_SCORE,
        "criteria": {
            "communication": {
                "title": COMMUNICATION_TITLE,
                "score": 0,
                "max_score": MAX_COMMUNICATION_SCORE,
                "comment": feedback.get("summary") or "",
            },
            "organization": {
                "title": ORGANIZATION_TITLE,
                "score": 0,
                "max_score": MAX_ORGANIZATION_SCORE,
                "comment": "",
            },
            "language": {
                "title": LANGUAGE_TITLE,
                "score": 0,
                "max_score": MAX_LANGUAGE_SCORE,
                "comment": "",
            },
        },
        "recommendations": [],
    }


def _build_summary(evaluation: dict) -> str:
    criteria = evaluation.get("criteria") or {}
    comments = [
        criteria.get("communication", {}).get("comment"),
        criteria.get("organization", {}).get("comment"),
        criteria.get("language", {}).get("comment"),
    ]
    return " ".join(comment for comment in comments if comment)[:1000]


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
