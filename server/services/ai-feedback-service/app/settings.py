import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    database_url: str
    kafka_bootstrap_servers: str
    kafka_answer_uploaded_topic: str
    kafka_feedback_created_topic: str
    kafka_consumer_group: str
    consumer_enabled: bool
    outbox_publisher_enabled: bool
    outbox_poll_interval_seconds: float


def parse_bool(value: str) -> bool:
    return value.lower() in {"1", "true", "yes", "on"}


def get_settings() -> Settings:
    return Settings(
        database_url=os.getenv(
            "AI_FEEDBACK_DATABASE_URL",
            "postgresql://speaking:speaking@postgres:5432/ai_feedback_db",
        ),
        kafka_bootstrap_servers=os.getenv("KAFKA_BOOTSTRAP_SERVERS", "kafka:9092"),
        kafka_answer_uploaded_topic=os.getenv(
            "KAFKA_ANSWER_UPLOADED_TOPIC",
            "answer.uploaded",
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
    )
