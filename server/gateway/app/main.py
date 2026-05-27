import httpx
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.answers import answers_router
from app.api.auth import auth_router
from app.api.feedback import feedback_router
from app.api.questions import questions_router
from app.settings import get_settings

app = FastAPI(
    title="Speaking Trainer API Gateway",
    description=(
        "Public HTTP API for the Speaking Trainer frontend. "
        "Frontend should call only this gateway, not internal services, Postgres, or MinIO."
    ),
    version="0.1.0",
)

settings = get_settings()

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.client_origins,
    allow_origin_regex=settings.client_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(answers_router)
app.include_router(auth_router)
app.include_router(feedback_router)
app.include_router(questions_router)


async def check_service(base_url: str) -> dict:
    try:
        async with httpx.AsyncClient(timeout=3) as client:
            response = await client.get(f"{base_url}/health/ready")
        return {
            "ok": response.is_success,
            "status_code": response.status_code,
        }
    except httpx.HTTPError as exc:
        return {
            "ok": False,
            "error": exc.__class__.__name__,
        }


@app.get("/health")
async def health_check():
    return {"ok": True, "service": "api-gateway"}


@app.get("/health/live")
async def live_check():
    return {"ok": True, "service": "api-gateway"}


@app.get("/api/status")
async def status():
    answers_status = await check_service(settings.answers_service_url)
    ai_feedback_status = await check_service(settings.ai_feedback_service_url)
    auth_status = await check_service(settings.auth_service_url)
    questions_status = await check_service(settings.questions_service_url)
    transcription_status = await check_service(settings.transcription_service_url)

    return {
        "ready": (
            answers_status["ok"]
            and ai_feedback_status["ok"]
            and auth_status["ok"]
            and questions_status["ok"]
            and transcription_status["ok"]
        ),
        "service": "api-gateway",
        "dependencies": {
            "answers-service": answers_status,
            "ai-feedback-service": ai_feedback_status,
            "auth-service": auth_status,
            "questions-service": questions_status,
            "transcription-service": transcription_status,
        },
    }
