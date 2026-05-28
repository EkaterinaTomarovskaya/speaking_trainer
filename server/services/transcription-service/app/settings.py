import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    answers_service_url: str
    kafka_bootstrap_servers: str
    kafka_answer_uploaded_topic: str
    kafka_consumer_group: str
    consumer_enabled: bool
    minio_endpoint: str
    minio_access_key: str
    minio_secret_key: str
    minio_answers_bucket: str
    openai_api_key: str | None
    openai_model: str
    openai_timeout_seconds: float
    provider: str
    local_model: str
    local_device: str
    local_compute_type: str
    min_audio_seconds: float
    silence_threshold: float


def parse_bool(value: str) -> bool:
    return value.lower() in {"1", "true", "yes", "on"}


def get_settings() -> Settings:
    return Settings(
        answers_service_url=os.getenv("ANSWERS_SERVICE_URL", "http://answers-service:8000"),
        kafka_bootstrap_servers=os.getenv("KAFKA_BOOTSTRAP_SERVERS", "kafka:9092"),
        kafka_answer_uploaded_topic=os.getenv(
            "KAFKA_ANSWER_UPLOADED_TOPIC",
            "answer.uploaded",
        ),
        kafka_consumer_group=os.getenv(
            "TRANSCRIPTION_KAFKA_CONSUMER_GROUP",
            "transcription-service",
        ),
        consumer_enabled=parse_bool(os.getenv("TRANSCRIPTION_CONSUMER_ENABLED", "true")),
        minio_endpoint=os.getenv("MINIO_ENDPOINT", "minio:9000"),
        minio_access_key=os.getenv("MINIO_ACCESS_KEY", "minioadmin"),
        minio_secret_key=os.getenv("MINIO_SECRET_KEY", "minioadmin"),
        minio_answers_bucket=os.getenv("MINIO_ANSWERS_BUCKET", "speaking-user-answers"),
        openai_api_key=os.getenv("TRANSCRIPTION_OPENAI_API_KEY") or None,
        openai_model=os.getenv("TRANSCRIPTION_OPENAI_MODEL", "gpt-4o-mini-transcribe"),
        openai_timeout_seconds=float(
            os.getenv("TRANSCRIPTION_OPENAI_TIMEOUT_SECONDS", "60"),
        ),
        provider=os.getenv("TRANSCRIPTION_PROVIDER", "local").lower(),
        local_model=os.getenv("TRANSCRIPTION_LOCAL_MODEL", "base.en"),
        local_device=os.getenv("TRANSCRIPTION_LOCAL_DEVICE", "cpu"),
        local_compute_type=os.getenv("TRANSCRIPTION_LOCAL_COMPUTE_TYPE", "int8"),
        min_audio_seconds=float(os.getenv("TRANSCRIPTION_MIN_AUDIO_SECONDS", "0.5")),
        silence_threshold=float(os.getenv("TRANSCRIPTION_SILENCE_THRESHOLD", "0.0015")),
    )
