import os
from fastapi import FastAPI, Request, Response, Body
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import httpx

app = FastAPI(title="Speaking Trainer API Gateway")

client_origin = os.getenv("CLIENT_ORIGIN", "http://localhost:3000")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[client_origin],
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
    email: str
    password: str

@app.get("/health")
async def health_check():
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