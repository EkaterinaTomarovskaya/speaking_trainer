import httpx

from app.settings import get_settings


class TranscriptionError(RuntimeError):
    pass


def transcribe_audio(*, content: bytes, filename: str, content_type: str) -> str:
    settings = get_settings()
    if not settings.openai_api_key:
        raise TranscriptionError("TRANSCRIPTION_OPENAI_API_KEY is not configured")

    try:
        response = httpx.post(
            "https://api.openai.com/v1/audio/transcriptions",
            headers={"Authorization": f"Bearer {settings.openai_api_key}"},
            data={
                "model": settings.openai_model,
                "language": "en",
            },
            files={
                "file": (filename, content, content_type),
            },
            timeout=settings.openai_timeout_seconds,
        )
        response.raise_for_status()
    except httpx.HTTPError as exc:
        raise TranscriptionError(f"OpenAI transcription request failed: {exc}") from exc

    transcription = response.json().get("text", "").strip()
    if not transcription:
        raise TranscriptionError("OpenAI returned an empty transcription")
    return transcription
