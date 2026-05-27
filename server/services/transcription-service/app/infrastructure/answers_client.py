from uuid import UUID

import httpx

from app.settings import get_settings


class AnswersServiceError(RuntimeError):
    pass


def check_answers_service() -> None:
    settings = get_settings()
    try:
        response = httpx.get(
            f"{settings.answers_service_url}/health/ready",
            timeout=5,
        )
        response.raise_for_status()
    except httpx.HTTPError as exc:
        raise AnswersServiceError("Answers service is not ready") from exc


def get_answer(answer_id: UUID) -> dict:
    settings = get_settings()
    try:
        response = httpx.get(
            f"{settings.answers_service_url}/answers/{answer_id}",
            timeout=5,
        )
        response.raise_for_status()
        return response.json()
    except httpx.HTTPError as exc:
        raise AnswersServiceError(f"Failed to fetch answer {answer_id}") from exc


def save_transcription(answer_id: UUID, transcription: str) -> dict:
    settings = get_settings()
    try:
        response = httpx.patch(
            f"{settings.answers_service_url}/answers/{answer_id}/transcription",
            json={"transcription": transcription},
            timeout=10,
        )
        response.raise_for_status()
        return response.json()
    except httpx.HTTPError as exc:
        raise AnswersServiceError(f"Failed to save transcription for {answer_id}") from exc


def save_transcription_error(answer_id: UUID, error: str) -> dict:
    settings = get_settings()
    try:
        response = httpx.patch(
            f"{settings.answers_service_url}/answers/{answer_id}/transcription-error",
            json={"error": error},
            timeout=10,
        )
        response.raise_for_status()
        return response.json()
    except httpx.HTTPError as exc:
        raise AnswersServiceError(f"Failed to save transcription error for {answer_id}") from exc
