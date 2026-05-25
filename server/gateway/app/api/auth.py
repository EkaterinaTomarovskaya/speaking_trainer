import httpx
from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel, Field

from app.settings import get_settings

auth_router = APIRouter(
    prefix="/api/auth",
    tags=["auth"],
)

settings = get_settings()


class RegisterRequest(BaseModel):
    email: str = Field(
        examples=["student@example.com"],
        description="User email. It must be unique inside auth_db.",
    )
    username: str = Field(
        examples=["student"],
        description="Display name for the user.",
    )
    password: str = Field(
        min_length=6,
        examples=["dev-password"],
        description="Plain password from the frontend. It is hashed before saving.",
    )


class LoginRequest(BaseModel):
    email: str = Field(examples=["student@example.com"])
    password: str = Field(min_length=6, examples=["dev-password"])


class TokenResponse(BaseModel):
    access_token: str = Field(description="JWT access token.")
    token_type: str = Field(default="bearer", examples=["bearer"])


class UserResponse(BaseModel):
    email: str = Field(examples=["student@example.com"])
    username: str = Field(examples=["student"])


async def proxy_auth_request(method: str, path: str, **kwargs):
    try:
        async with httpx.AsyncClient(timeout=5) as client:
            response = await client.request(
                method,
                f"{settings.auth_service_url}{path}",
                **kwargs,
            )
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Auth service is unavailable: {exc.__class__.__name__}",
        ) from exc

    if response.is_error:
        raise HTTPException(status_code=response.status_code, detail=response.text)
    return response.json()


@auth_router.post(
    "/register",
    response_model=TokenResponse,
    summary="Register user",
    description=(
        "Creates a user in auth-service and returns a bearer token. "
        "Frontend should call this gateway endpoint, not auth-service directly."
    ),
    responses={
        400: {"description": "Email is already registered or request is invalid."},
        502: {"description": "Internal auth-service is unavailable."},
    },
)
async def register_user(payload: RegisterRequest):
    return await proxy_auth_request(
        "POST",
        "/auth/register",
        json=payload.model_dump(),
    )


@auth_router.post(
    "/login",
    response_model=TokenResponse,
    summary="Login user",
    description="Checks email/password in auth-service and returns a bearer token.",
    responses={
        401: {"description": "Invalid email or password."},
        502: {"description": "Internal auth-service is unavailable."},
    },
)
async def login_user(payload: LoginRequest):
    return await proxy_auth_request(
        "POST",
        "/auth/login",
        json=payload.model_dump(),
    )


@auth_router.get(
    "/me",
    response_model=UserResponse,
    summary="Get current user",
    description=(
        "Returns the current user profile. "
        "Send the token as `Authorization: Bearer <access_token>`."
    ),
    responses={
        401: {"description": "Missing, invalid, or expired bearer token."},
        502: {"description": "Internal auth-service is unavailable."},
    },
)
async def get_current_user(authorization: str = Header(...)):
    return await proxy_auth_request(
        "GET",
        "/auth/me",
        headers={"Authorization": authorization},
    )
