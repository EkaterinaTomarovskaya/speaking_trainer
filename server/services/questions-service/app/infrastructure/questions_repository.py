import re

import psycopg
from psycopg.rows import dict_row

from app.settings import get_settings


def get_connection():
    return psycopg.connect(get_settings().database_url, row_factory=dict_row)


def check_database() -> None:
    with get_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()


def list_topics() -> list[dict]:
    with get_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT id, title
                FROM topics
                ORDER BY title
                """
            )
            return cursor.fetchall()


def list_question_sets() -> list[dict]:
    with get_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT
                    qs.id,
                    qs.task_type,
                    qs.topic_id,
                    t.title AS topic,
                    qs.intro
                FROM question_sets qs
                JOIN topics t ON t.id = qs.topic_id
                ORDER BY t.title, qs.id
                """
            )
            rows = cursor.fetchall()

    return [
        {
            "id": row["id"],
            "task_type": row["task_type"],
            "topic_id": row["topic_id"],
            "topic": row["topic"],
            "intro": row["intro"],
            "audio_url": f"/api/questions/{row['id']}/audio",
        }
        for row in rows
    ]


def get_question_set(question_set_id: str) -> dict | None:
    with get_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT
                    qs.id,
                    qs.task_type,
                    qs.topic_id,
                    t.title AS topic,
                    qs.intro
                FROM question_sets qs
                JOIN topics t ON t.id = qs.topic_id
                WHERE qs.id = %s
                """,
                (question_set_id,),
            )
            question_set = cursor.fetchone()

            if question_set is None:
                return None

            cursor.execute(
                """
                SELECT id, starts_at_seconds, answer_starts_at_seconds
                FROM questions
                WHERE question_set_id = %s
                ORDER BY starts_at_seconds
                """,
                (question_set_id,),
            )
            question_timings = cursor.fetchall()

    return {
        "id": question_set["id"],
        "task_type": question_set["task_type"],
        "topic_id": question_set["topic_id"],
        "topic": question_set["topic"],
        "intro": question_set["intro"],
        "audio_url": f"/api/questions/{question_set['id']}/audio",
        "question_timings": [
            {
                "id": row["id"],
                "starts_at_seconds": float(row["starts_at_seconds"]),
                "answer_starts_at_seconds": float(row["answer_starts_at_seconds"]),
            }
            for row in question_timings
        ],
    }


def get_question(question_id: str) -> dict | None:
    with get_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT id, question_set_id, text
                FROM questions
                WHERE id = %s
                """,
                (question_id,),
            )
            question = cursor.fetchone()

    if question is None:
        return None

    return {
        "id": question["id"],
        "question_set_id": question["question_set_id"],
        "question_number": _parse_question_number(question["id"]),
        "text": question["text"],
    }


def get_question_set_audio(question_set_id: str) -> dict | None:
    with get_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT source_audio_file, audio_object_key
                FROM question_sets
                WHERE id = %s
                """,
                (question_set_id,),
            )
            row = cursor.fetchone()

    if row is None:
        return None

    return {
        "source_audio_file": row["source_audio_file"],
        "object_key": row["audio_object_key"],
    }


def _parse_question_number(question_id: str) -> int | None:
    match = re.search(r"_q(\d+)$", question_id)
    if match is None:
        return None
    return int(match.group(1))
