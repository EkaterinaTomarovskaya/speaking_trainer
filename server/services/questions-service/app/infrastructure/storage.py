from minio import Minio

from app.settings import get_settings

def get_bucket_name() -> str:
    return get_settings().minio_content_bucket


def get_minio_client() -> Minio:
    settings = get_settings()
    return Minio(
        settings.minio_endpoint,
        access_key=settings.minio_access_key,
        secret_key=settings.minio_secret_key,
        secure=False,
    )


def get_audio_object(object_key: str):
    return get_minio_client().get_object(get_bucket_name(), object_key)


def check_content_bucket() -> None:
    client = get_minio_client()
    bucket_name = get_bucket_name()
    if not client.bucket_exists(bucket_name):
        raise RuntimeError(f"MinIO bucket does not exist: {bucket_name}")
