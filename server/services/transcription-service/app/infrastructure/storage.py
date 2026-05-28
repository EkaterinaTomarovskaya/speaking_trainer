from minio import Minio

from app.settings import get_settings


def get_minio_client() -> Minio:
    settings = get_settings()
    return Minio(
        settings.minio_endpoint,
        access_key=settings.minio_access_key,
        secret_key=settings.minio_secret_key,
        secure=False,
    )


def check_storage() -> None:
    settings = get_settings()
    client = get_minio_client()
    if not client.bucket_exists(settings.minio_answers_bucket):
        raise RuntimeError(f"MinIO bucket does not exist: {settings.minio_answers_bucket}")


def download_answer_audio(object_key: str) -> bytes:
    settings = get_settings()
    response = get_minio_client().get_object(settings.minio_answers_bucket, object_key)
    try:
        return response.read()
    finally:
        response.close()
        response.release_conn()
