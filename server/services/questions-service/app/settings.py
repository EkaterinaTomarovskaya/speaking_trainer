import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    database_url: str
    minio_endpoint: str
    minio_access_key: str
    minio_secret_key: str
    minio_content_bucket: str


def get_settings() -> Settings:
    return Settings(
        database_url=os.getenv(
            "QUESTIONS_DATABASE_URL",
            "postgresql://speaking:speaking@postgres:5432/questions_db",
        ),
        minio_endpoint=os.getenv("MINIO_ENDPOINT", "minio:9000"),
        minio_access_key=os.getenv("MINIO_ACCESS_KEY", "minioadmin"),
        minio_secret_key=os.getenv("MINIO_SECRET_KEY", "minioadmin"),
        minio_content_bucket=os.getenv("MINIO_CONTENT_BUCKET", "speaking-content-assets"),
    )
