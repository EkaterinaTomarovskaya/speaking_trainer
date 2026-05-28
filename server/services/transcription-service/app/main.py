from fastapi import FastAPI

from app.infrastructure.answers_client import check_answers_service
from app.infrastructure.event_consumer import AnswerUploadedConsumer
from app.infrastructure.storage import check_storage

app = FastAPI(
    title="Transcription Service",
    description=(
        "Internal service that consumes answer.uploaded events, transcribes answer audio, "
        "and saves the text back through answers-service."
    ),
    version="0.1.0",
)

answer_uploaded_consumer = AnswerUploadedConsumer()


@app.on_event("startup")
def startup() -> None:
    answer_uploaded_consumer.start()


@app.on_event("shutdown")
def shutdown() -> None:
    answer_uploaded_consumer.stop()


@app.get("/health")
async def health_check():
    return {"ok": True, "service": "transcription-service"}


@app.get("/health/live")
async def live_check():
    return {"ok": True, "service": "transcription-service"}


@app.get("/health/ready")
def ready_check():
    check_storage()
    check_answers_service()
    return {
        "ok": True,
        "service": "transcription-service",
        "checks": {
            "storage": "ok",
            "answers-service": "ok",
        },
    }
