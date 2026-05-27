from uuid import UUID, uuid4

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.infrastructure.answers_repository import create_answer, get_answer
from app.infrastructure.storage import build_answer_audio_key, upload_answer_audio
from app.schemas.answers import AnswerResponse
from app.settings import get_settings

answers_router = APIRouter(tags=["answers"])


@answers_router.post(
    "/answers",
    response_model=AnswerResponse,
    summary="Upload answer audio",
    description=(
        "Stores a user's voice answer in MinIO and saves answer metadata "
        "in answers_db. Transcription is optional on the MVP stage."
    ),
)
async def upload_answer(
    audio: UploadFile = File(..., description="Voice answer audio file."),
    user_id: str = Form(..., description="User namespace for the answer object key."),
    question_set_id: str = Form(..., description="Question set this answer belongs to."),
    question_id: str | None = Form(default=None, description="Optional concrete question id."),
    transcription: str = Form(default="", description="Optional frontend/STT transcription."),
):
    content = await audio.read()
    if not content:
        raise HTTPException(status_code=400, detail="Audio file is empty")

    settings = get_settings()
    if len(content) > settings.max_upload_bytes:
        raise HTTPException(status_code=413, detail="Audio file is too large")

    answer_id = uuid4()
    content_type = audio.content_type or "application/octet-stream"
    object_key = build_answer_audio_key(
        user_id=user_id,
        answer_id=answer_id,
        filename=audio.filename,
        content_type=content_type,
    )
    upload_answer_audio(
        object_key=object_key,
        content=content,
        content_type=content_type,
    )

    return create_answer(
        answer_id=answer_id,
        user_id=user_id,
        question_set_id=question_set_id,
        question_id=question_id,
        audio_object_key=object_key,
        audio_content_type=content_type,
        audio_size_bytes=len(content),
        transcription=transcription,
    )


@answers_router.get(
    "/answers/{answer_id}",
    response_model=AnswerResponse,
    summary="Get answer metadata",
)
def get_answer_metadata(answer_id: UUID):
    answer = get_answer(answer_id)
    if answer is None:
        raise HTTPException(status_code=404, detail="Answer not found")
    return answer
