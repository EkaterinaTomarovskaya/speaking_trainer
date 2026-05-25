import httpx
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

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

app.include_router(questions_router)

@app.get("/health")
async def health_check():
    return {
        "ok": True,
        "service": "api-gateway"
    }


@app.get("/health/live")
async def live_check():
    return {"ok": True, "service": "api-gateway"}


@app.get("/api/status")
async def status():
    questions_status = {
        "ok": False,
        "detail": "not checked",
    }
    try:
        async with httpx.AsyncClient(timeout=3) as client:
            response = await client.get(f"{settings.questions_service_url}/health/ready")
        questions_status = {
            "ok": response.is_success,
            "status_code": response.status_code,
        }
    except httpx.HTTPError as exc:
        questions_status = {
            "ok": False,
            "error": exc.__class__.__name__,
        }

    ready = questions_status["ok"]
    return {
        "ready": ready,
        "service": "api-gateway",
        "dependencies": {
            "questions-service": questions_status,
        },
    }
