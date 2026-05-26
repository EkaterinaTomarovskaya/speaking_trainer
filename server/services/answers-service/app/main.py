from fastapi import FastAPI

from app.api.answers import answers_router
from app.infrastructure.answers_repository import check_database
from app.infrastructure.outbox_publisher import OutboxPublisher
from app.infrastructure.storage import check_answers_bucket

app = FastAPI(
    title="Answers Service",
    description=(
        "Internal service for voice answer uploads. "
        "The frontend should use gateway `/api/answers/*` endpoints instead of calling this service directly."
    ),
    version="0.1.0",
)

app.include_router(answers_router)
outbox_publisher = OutboxPublisher()


@app.on_event("startup")
def startup() -> None:
    outbox_publisher.start()


@app.on_event("shutdown")
def shutdown() -> None:
    outbox_publisher.stop()


@app.get("/health")
async def health_check():
    return {"ok": True, "service": "answers-service"}


@app.get("/health/live")
async def live_check():
    return {"ok": True, "service": "answers-service"}


@app.get("/health/ready")
def ready_check():
    check_database()
    check_answers_bucket()
    return {
        "ok": True,
        "service": "answers-service",
        "checks": {
            "database": "ok",
            "minio": "ok",
        },
    }
