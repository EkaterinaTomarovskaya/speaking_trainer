import json
import urllib.error
import urllib.request
from uuid import UUID

from app.settings import get_settings


class InternalServiceError(RuntimeError):
    pass


def _get_json(url: str, timeout: float = 5) -> dict:
    request = urllib.request.Request(url, headers={"Accept": "application/json"})
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            return json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        if exc.code == 404:
            raise LookupError(url) from exc
        raise InternalServiceError(f"GET {url} failed with {exc.code}") from exc
    except (urllib.error.URLError, TimeoutError) as exc:
        raise InternalServiceError(f"GET {url} failed") from exc


def get_answer_context(answer_id: UUID) -> dict:
    settings = get_settings()
    return _get_json(f"{settings.answers_service_url}/answers/{answer_id}")


def get_question_context(question_id: str | None) -> dict:
    if not question_id:
        return {
            "id": None,
            "question_set_id": None,
            "question_number": None,
            "text": "",
        }

    settings = get_settings()
    return _get_json(f"{settings.questions_service_url}/questions/{question_id}")
