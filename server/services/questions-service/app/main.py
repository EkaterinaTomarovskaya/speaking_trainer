from fastapi import FastAPI

from app.api.questions import questions_router
from app.infrastructure.questions_repository import check_database
from app.infrastructure.storage import check_content_bucket

app = FastAPI(title="Questions Service", version="0.1.0")

app.include_router(questions_router)


@app.get("/health")
async def health_check():
    return {"ok": True, "service": "questions-service"}


@app.get("/health/live")
async def live_check():
    return {"ok": True, "service": "questions-service"}


@app.get("/health/ready")
def ready_check():
    check_database()
    check_content_bucket()
    return {
        "ok": True,
        "service": "questions-service",
        "checks": {
            "database": "ok",
            "minio": "ok",
        },
    }
