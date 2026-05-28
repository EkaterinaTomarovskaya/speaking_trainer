import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    client_origins: list[str]
    client_origin_regex: str | None
    auth_service_url: str
    answers_service_url: str
    ai_feedback_service_url: str
    transcription_service_url: str
    questions_service_url: str


def parse_csv(value: str) -> list[str]:
    return [item.strip() for item in value.split(",") if item.strip()]


def get_settings() -> Settings:
    legacy_client_origin = os.getenv("CLIENT_ORIGIN", "http://localhost:3000")
    client_origins = os.getenv("CLIENT_ORIGINS", legacy_client_origin)
    return Settings(
        client_origins=parse_csv(client_origins),
        client_origin_regex=os.getenv(
            "CLIENT_ORIGIN_REGEX",
            r"^https?://(localhost|127\.0\.0\.1|100\.\d{1,3}\.\d{1,3}\.\d{1,3})(:\d+)?$|^https://[a-zA-Z0-9.-]+\.ts\.net$",
        ),
        auth_service_url=os.getenv(
            "AUTH_SERVICE_URL",
            "http://auth-service:8000",
        ),
        answers_service_url=os.getenv(
            "ANSWERS_SERVICE_URL",
            "http://answers-service:8000",
        ),
        ai_feedback_service_url=os.getenv(
            "AI_FEEDBACK_SERVICE_URL",
            "http://ai-feedback-service:8000",
        ),
        transcription_service_url=os.getenv(
            "TRANSCRIPTION_SERVICE_URL",
            "http://transcription-service:8000",
        ),
        questions_service_url=os.getenv(
            "QUESTIONS_SERVICE_URL",
            "http://questions-service:8000",
        ),
    )
