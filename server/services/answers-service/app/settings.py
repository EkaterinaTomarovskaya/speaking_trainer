import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    database_url: str
    kafka_answer_uploaded_topic: str
    kafka_answer_transcribed_topic: str
    kafka_bootstrap_servers: str
    minio_endpoint: str
    minio_access_key: str
    minio_secret_key: str
    minio_answers_bucket: str
    max_upload_bytes: int
    outbox_publisher_enabled: bool
    outbox_poll_interval_seconds: float


def get_settings() -> Settings:
    max_upload_mb = int(os.getenv("ANSWERS_MAX_UPLOAD_MB", "50"))
    return Settings(
        database_url=os.getenv(
            "ANSWERS_DATABASE_URL",
            "postgresql://speaking:speaking@postgres:5432/answers_db",
        ),
        kafka_answer_uploaded_topic=os.getenv(
            "KAFKA_ANSWER_UPLOADED_TOPIC",
            "answer.uploaded",
        ),
        kafka_answer_transcribed_topic=os.getenv(
            "KAFKA_ANSWER_TRANSCRIBED_TOPIC",
            "answer.transcribed",
        ),
        kafka_bootstrap_servers=os.getenv("KAFKA_BOOTSTRAP_SERVERS", "kafka:9092"),
        minio_endpoint=os.getenv("MINIO_ENDPOINT", "minio:9000"),
        minio_access_key=os.getenv("MINIO_ACCESS_KEY", "minioadmin"),
        minio_secret_key=os.getenv("MINIO_SECRET_KEY", "minioadmin"),
        minio_answers_bucket=os.getenv("MINIO_ANSWERS_BUCKET", "speaking-user-answers"),
        max_upload_bytes=max_upload_mb * 1024 * 1024,
        outbox_publisher_enabled=os.getenv(
            "ANSWERS_OUTBOX_PUBLISHER_ENABLED",
            "true",
        ).lower()
        == "true",
        outbox_poll_interval_seconds=float(
            os.getenv("ANSWERS_OUTBOX_POLL_INTERVAL_SECONDS", "2"),
        ),
    )
