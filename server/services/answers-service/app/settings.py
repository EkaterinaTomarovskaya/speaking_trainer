import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    database_url: str
    minio_endpoint: str
    minio_access_key: str
    minio_secret_key: str
    minio_answers_bucket: str
    max_upload_bytes: int


def get_settings() -> Settings:
    max_upload_mb = int(os.getenv("ANSWERS_MAX_UPLOAD_MB", "50"))
    return Settings(
        database_url=os.getenv(
            "ANSWERS_DATABASE_URL",
            "postgresql://speaking:speaking@postgres:5432/answers_db",
        ),
        minio_endpoint=os.getenv("MINIO_ENDPOINT", "minio:9000"),
        minio_access_key=os.getenv("MINIO_ACCESS_KEY", "minioadmin"),
        minio_secret_key=os.getenv("MINIO_SECRET_KEY", "minioadmin"),
        minio_answers_bucket=os.getenv("MINIO_ANSWERS_BUCKET", "speaking-user-answers"),
        max_upload_bytes=max_upload_mb * 1024 * 1024,
    )
