from uuid import UUID

import httpx
from fastapi import APIRouter, File, Form, Header, HTTPException, UploadFile
from pydantic import BaseModel, Field

from app.settings import get_settings

answers_router = APIRouter(
    prefix="/api/answers",
    tags=["answers"],
)

settings = get_settings()


class AnswerResponse(BaseModel):
    id: UUID
    user_id: str = Field(examples=["student@example.com"])
    question_set_id: str = Field(examples=["audio_001_216725"])
    question_id: str | None = Field(default=None, examples=["audio_001_216725_q1"])
    audio_object_key: str = Field(
        examples=["users/student@example.com/answers/4d9f.../audio.webm"],
    )
    audio_content_type: str = Field(examples=["audio/webm"])
    audio_size_bytes: int = Field(examples=[123456])
    transcription: str = Field(default="", examples=["My answer transcription"])
    transcription_status: str = Field(examples=["pending"])
    transcription_error: str | None = Field(default=None, examples=[None])
    status: str = Field(examples=["uploaded"])
    created_at: str
    transcribed_at: str | None = None


async def resolve_user_id(
    authorization: str | None,
    x_dev_user_id: str | None,
) -> str:
    if authorization:
        try:
            async with httpx.AsyncClient(timeout=5) as client:
                response = await client.get(
                    f"{settings.auth_service_url}/auth/me",
                    headers={"Authorization": authorization},
                )
        except httpx.HTTPError as exc:
            raise HTTPException(
                status_code=502,
                detail=f"Auth service is unavailable: {exc.__class__.__name__}",
            ) from exc

        if response.is_error:
            raise HTTPException(status_code=response.status_code, detail=response.text)
        return response.json()["email"]

    return x_dev_user_id or "dev-user"


@answers_router.post(
    "",
    response_model=AnswerResponse,
    summary="Upload voice answer",
    description=(
        "Accepts a frontend voice recording, stores it through answers-service "
        "in MinIO, and returns answer metadata. If `Authorization` is present, "
        "the user namespace is taken from auth-service `/auth/me`. Without auth, "
        "local MVP falls back to `X-Dev-User-Id` or `dev-user`."
    ),
    responses={
        400: {"description": "Invalid or empty audio upload."},
        413: {"description": "Audio upload is too large."},
        502: {"description": "Internal auth-service or answers-service is unavailable."},
    },
)
async def upload_answer(
    audio: UploadFile = File(..., description="Voice answer audio file."),
    question_set_id: str = Form(..., description="Question set this answer belongs to."),
    question_id: str | None = Form(default=None, description="Optional concrete question id."),
    transcription: str = Form(
        default="",
        description="Optional precomputed transcription. Normally empty; backend transcription fills it.",
    ),
    authorization: str | None = Header(default=None),
    x_dev_user_id: str | None = Header(default=None),
):
    user_id = await resolve_user_id(authorization, x_dev_user_id)
    content = await audio.read()

    data = {
        "user_id": user_id,
        "question_set_id": question_set_id,
        "transcription": transcription,
    }
    if question_id:
        data["question_id"] = question_id

    files = {
        "audio": (
            audio.filename or "answer.webm",
            content,
            audio.content_type or "application/octet-stream",
        )
    }

    try:
        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.post(
                f"{settings.answers_service_url}/answers",
                data=data,
                files=files,
            )
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Answers service is unavailable: {exc.__class__.__name__}",
        ) from exc

    if response.is_error:
        raise HTTPException(status_code=response.status_code, detail=response.text)
    return response.json()


@answers_router.get(
    "/{answer_id}",
    response_model=AnswerResponse,
    summary="Get answer metadata",
)
async def get_answer(answer_id: UUID):
    try:
        async with httpx.AsyncClient(timeout=5) as client:
            response = await client.get(f"{settings.answers_service_url}/answers/{answer_id}")
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Answers service is unavailable: {exc.__class__.__name__}",
        ) from exc

    if response.is_error:
        raise HTTPException(status_code=response.status_code, detail=response.text)
    return response.json()
