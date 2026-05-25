from uuid import UUID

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
                    status
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, 'uploaded')
                RETURNING
                    id,
                    user_id,
                    question_set_id,
                    question_id,
                    audio_object_key,
                    audio_content_type,
                    audio_size_bytes,
                    transcription,
                    status,
                    created_at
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
                ),
            )
            return cursor.fetchone()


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
                    status,
                    created_at
                FROM answers
                WHERE id = %s
                """,
                (answer_id,),
            )
            return cursor.fetchone()
