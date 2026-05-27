from fastapi import FastAPI

from app.api.feedback import feedback_router
from app.infrastructure.event_consumer import AnswerUploadedConsumer
from app.infrastructure.feedback_repository import check_database
from app.infrastructure.outbox_publisher import FeedbackOutboxPublisher

app = FastAPI(
    title="AI Feedback Service",
    description=(
        "Internal service for asynchronous answer feedback. "
        "It consumes answer.uploaded events, evaluates the transcription by EGE interview criteria, "
        "and stores feedback in ai_feedback_db."
    ),
    version="0.1.0",
)

app.include_router(feedback_router)
answer_uploaded_consumer = AnswerUploadedConsumer()
outbox_publisher = FeedbackOutboxPublisher()


@app.on_event("startup")
def startup() -> None:
    answer_uploaded_consumer.start()
    outbox_publisher.start()


@app.on_event("shutdown")
def shutdown() -> None:
    answer_uploaded_consumer.stop()
    outbox_publisher.stop()


@app.get("/health")
async def health_check():
    return {"ok": True, "service": "ai-feedback-service"}


@app.get("/health/live")
async def live_check():
    return {"ok": True, "service": "ai-feedback-service"}


@app.get("/health/ready")
def ready_check():
    check_database()
    return {
        "ok": True,
        "service": "ai-feedback-service",
        "checks": {
            "database": "ok",
        },
    }
