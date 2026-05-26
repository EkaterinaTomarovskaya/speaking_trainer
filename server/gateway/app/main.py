import os
from fastapi import FastAPI, Request, Response, Body
import httpx
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import httpx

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

AUTH_SERVICE_URL = os.getenv("AUTH_SERVICE_URL", "http://auth-service:8001")

# Модели для Swagger
class RegisterRequest(BaseModel):
    email: str
    username: str
    password: str

class LoginRequest(BaseModel):
    username: str
    password: str
app.include_router(questions_router)

@app.get("/health")
async def health_check():
    return {"ok": True, "service": "api-gateway"}


@app.get("/health/live")
async def live_check():
    return {"ok": True, "service": "api-gateway"}


@app.get("/api/status")
async def status():
    return {"ready": True, "message": "API Gateway is ready"}

@app.post("/auth/register")
async def proxy_register(data: RegisterRequest):
    """Регистрация нового пользователя"""
    async with httpx.AsyncClient() as client:
        response = await client.post(
            f"{AUTH_SERVICE_URL}/auth/register",
            json=data.dict(),
            headers={"Content-Type": "application/json"}
        )
        return Response(
            content=response.content,
            status_code=response.status_code,
            headers=dict(response.headers)
        )

@app.post("/auth/login")
async def proxy_login(data: LoginRequest):
    """Вход пользователя"""
    async with httpx.AsyncClient() as client:
        response = await client.post(
            f"{AUTH_SERVICE_URL}/auth/login",
            json=data.dict(),
            headers={"Content-Type": "application/json"}
        )
        return Response(
            content=response.content,
            status_code=response.status_code,
            headers=dict(response.headers)
        )

@app.get("/auth/me")
async def proxy_me(authorization: str = Body(None, embed=True)):
    """Получить данные текущего пользователя (требуется токен)"""
    async with httpx.AsyncClient() as client:
        headers = {"Authorization": authorization} if authorization else {}
        response = await client.get(
            f"{AUTH_SERVICE_URL}/auth/me",
            headers=headers
        )
        return Response(
            content=response.content,
            status_code=response.status_code,
            headers=dict(response.headers)
        )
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
