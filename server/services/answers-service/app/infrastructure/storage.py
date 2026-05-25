from io import BytesIO
from pathlib import Path
from uuid import UUID

from minio import Minio

from app.settings import get_settings


CONTENT_TYPE_EXTENSIONS = {
    "audio/webm": ".webm",
    "audio/mpeg": ".mp3",
    "audio/mp3": ".mp3",
    "audio/wav": ".wav",
    "audio/x-wav": ".wav",
    "audio/ogg": ".ogg",
}


def get_bucket_name() -> str:
    return get_settings().minio_answers_bucket


def get_minio_client() -> Minio:
    settings = get_settings()
    return Minio(
        settings.minio_endpoint,
        access_key=settings.minio_access_key,
        secret_key=settings.minio_secret_key,
        secure=False,
    )


def check_answers_bucket() -> None:
    client = get_minio_client()
    bucket_name = get_bucket_name()
    if not client.bucket_exists(bucket_name):
        raise RuntimeError(f"MinIO bucket does not exist: {bucket_name}")


def sanitize_path_part(value: str) -> str:
    safe = "".join(char if char.isalnum() or char in ("-", "_", ".", "@") else "_" for char in value)
    return safe.strip("._") or "unknown"


def get_audio_extension(filename: str | None, content_type: str) -> str:
    if content_type in CONTENT_TYPE_EXTENSIONS:
        return CONTENT_TYPE_EXTENSIONS[content_type]
    suffix = Path(filename or "").suffix.lower()
    if suffix in {".webm", ".mp3", ".wav", ".ogg", ".m4a"}:
        return suffix
    return ".webm"


def build_answer_audio_key(
    *,
    user_id: str,
    answer_id: UUID,
    filename: str | None,
    content_type: str,
) -> str:
    extension = get_audio_extension(filename, content_type)
    return f"users/{sanitize_path_part(user_id)}/answers/{answer_id}/audio{extension}"


def upload_answer_audio(
    *,
    object_key: str,
    content: bytes,
    content_type: str,
) -> None:
    get_minio_client().put_object(
        get_bucket_name(),
        object_key,
        BytesIO(content),
        length=len(content),
        content_type=content_type,
    )
