from io import BytesIO

import httpx

from app.settings import get_settings


class TranscriptionError(RuntimeError):
    pass


class OpenAIRateLimitError(TranscriptionError):
    pass


class NoSpeechDetectedError(TranscriptionError):
    pass


_local_model = None
_local_model_name: str | None = None
_local_device: str | None = None
_local_compute_type: str | None = None


def transcribe_audio(*, content: bytes, filename: str, content_type: str) -> str:
    settings = get_settings()
    provider = settings.provider

    if provider not in {"auto", "openai", "local"}:
        raise TranscriptionError(
            "TRANSCRIPTION_PROVIDER must be one of: auto, openai, local",
        )

    if provider == "local":
        return _transcribe_with_local_model(content=content)

    if provider == "auto" and not settings.openai_api_key:
        return _transcribe_with_local_model(content=content)

    try:
        return _transcribe_with_openai(
            content=content,
            filename=filename,
            content_type=content_type,
        )
    except TranscriptionError:
        if provider == "auto":
            return _transcribe_with_local_model(content=content)
        raise


def _transcribe_with_openai(*, content: bytes, filename: str, content_type: str) -> str:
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
    except httpx.HTTPStatusError as exc:
        if exc.response.status_code == 429:
            raise OpenAIRateLimitError(
                "OpenAI transcription request was rate limited",
            ) from exc
        raise TranscriptionError(f"OpenAI transcription request failed: {exc}") from exc
    except httpx.HTTPError as exc:
        raise TranscriptionError(f"OpenAI transcription request failed: {exc}") from exc

    transcription = response.json().get("text", "").strip()
    if not transcription:
        raise TranscriptionError("OpenAI returned an empty transcription")
    return transcription


def _transcribe_with_local_model(*, content: bytes) -> str:
    try:
        import numpy as np
        from faster_whisper import WhisperModel
        from faster_whisper.audio import decode_audio
    except ImportError as exc:
        raise TranscriptionError(
            "Local transcription requires faster-whisper. "
            "Install service dependencies or use TRANSCRIPTION_PROVIDER=openai.",
        ) from exc

    settings = get_settings()
    try:
        model = _get_local_model(WhisperModel)
    except Exception as exc:
        raise TranscriptionError(
            f"Local transcription model {settings.local_model} could not be loaded "
            "or downloaded. Check network access to HuggingFace, set HF_TOKEN for "
            "higher Hub limits, or mount a pre-downloaded model cache.",
        ) from exc

    audio = decode_audio(BytesIO(content), sampling_rate=16000)
    audio = np.asarray(audio, dtype=np.float32)
    _validate_audio_has_signal(audio)

    transcription = _transcribe_segments(
        model=model,
        audio=audio,
        vad_filter=False,
    )
    if not _has_spoken_words(transcription):
        transcription = _transcribe_segments(
            model=model,
            audio=audio,
            vad_filter=True,
        )

    if not _has_spoken_words(transcription):
        raise NoSpeechDetectedError(
            f"No speech detected by local model {settings.local_model}",
        )
    return transcription


def _validate_audio_has_signal(audio) -> None:
    import numpy as np

    settings = get_settings()
    duration_seconds = len(audio) / 16000
    mean_abs = float(np.mean(np.abs(audio))) if len(audio) else 0.0

    if duration_seconds < settings.min_audio_seconds:
        raise NoSpeechDetectedError(
            f"Audio is too short for transcription: {duration_seconds:.2f}s",
        )

    if mean_abs < settings.silence_threshold:
        raise NoSpeechDetectedError(
            f"No speech detected: audio is too quiet (mean amplitude {mean_abs:.6f})",
        )


def _transcribe_segments(*, model, audio, vad_filter: bool) -> str:
    segments, _ = model.transcribe(
        audio,
        language="en",
        beam_size=5,
        vad_filter=vad_filter,
        condition_on_previous_text=False,
    )
    return " ".join(segment.text.strip() for segment in segments).strip()


def _has_spoken_words(transcription: str) -> bool:
    return any(char.isalnum() for char in transcription)


def _get_local_model(whisper_model_class):
    global _local_compute_type
    global _local_device
    global _local_model
    global _local_model_name

    settings = get_settings()
    if (
        _local_model is not None
        and _local_model_name == settings.local_model
        and _local_device == settings.local_device
        and _local_compute_type == settings.local_compute_type
    ):
        return _local_model

    _local_model = whisper_model_class(
        settings.local_model,
        device=settings.local_device,
        compute_type=settings.local_compute_type,
    )
    _local_model_name = settings.local_model
    _local_device = settings.local_device
    _local_compute_type = settings.local_compute_type
    return _local_model
