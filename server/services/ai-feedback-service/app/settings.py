import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    database_url: str
    answers_service_url: str
    questions_service_url: str
    kafka_bootstrap_servers: str
    kafka_answer_transcribed_topic: str
    kafka_feedback_created_topic: str
    kafka_consumer_group: str
    consumer_enabled: bool
    outbox_publisher_enabled: bool
    outbox_poll_interval_seconds: float
    openai_api_key: str | None
    openai_model: str
    openai_timeout_seconds: float


def parse_bool(value: str) -> bool:
    return value.lower() in {"1", "true", "yes", "on"}


def get_settings() -> Settings:
    return Settings(
        database_url=os.getenv(
            "AI_FEEDBACK_DATABASE_URL",
            "postgresql://speaking:speaking@postgres:5432/ai_feedback_db",
        ),
        answers_service_url=os.getenv(
            "ANSWERS_SERVICE_URL",
            "http://answers-service:8000",
        ),
        questions_service_url=os.getenv(
            "QUESTIONS_SERVICE_URL",
            "http://questions-service:8000",
        ),
        kafka_bootstrap_servers=os.getenv("KAFKA_BOOTSTRAP_SERVERS", "kafka:9092"),
        kafka_answer_transcribed_topic=os.getenv(
            "KAFKA_ANSWER_TRANSCRIBED_TOPIC",
            "answer.transcribed",
        ),
        kafka_feedback_created_topic=os.getenv(
            "KAFKA_FEEDBACK_CREATED_TOPIC",
            "feedback.created",
        ),
        kafka_consumer_group=os.getenv(
            "AI_FEEDBACK_KAFKA_CONSUMER_GROUP",
            "ai-feedback-service",
        ),
        consumer_enabled=parse_bool(os.getenv("AI_FEEDBACK_CONSUMER_ENABLED", "true")),
        outbox_publisher_enabled=parse_bool(
            os.getenv("AI_FEEDBACK_OUTBOX_PUBLISHER_ENABLED", "true"),
        ),
        outbox_poll_interval_seconds=float(
            os.getenv("AI_FEEDBACK_OUTBOX_POLL_INTERVAL_SECONDS", "2"),
        ),
        openai_api_key=os.getenv("AI_FEEDBACK_OPENAI_API_KEY") or None,
        openai_model=os.getenv("AI_FEEDBACK_OPENAI_MODEL", "gpt-4.1-mini"),
        openai_timeout_seconds=float(os.getenv("AI_FEEDBACK_OPENAI_TIMEOUT_SECONDS", "30")),
    )
