import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    client_origin: str
    questions_service_url: str


def get_settings() -> Settings:
    return Settings(
        client_origin=os.getenv("CLIENT_ORIGIN", "http://localhost:3000"),
        questions_service_url=os.getenv(
            "QUESTIONS_SERVICE_URL",
            "http://questions-service:8000",
        ),
    )
