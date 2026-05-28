from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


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
    created_at: datetime
    transcribed_at: datetime | None = None


class TranscriptionUpdateRequest(BaseModel):
    transcription: str = Field(min_length=1, examples=["Actually, it depends on the situation..."])


class TranscriptionErrorRequest(BaseModel):
    error: str = Field(min_length=1, examples=["OpenAI transcription request failed"])
