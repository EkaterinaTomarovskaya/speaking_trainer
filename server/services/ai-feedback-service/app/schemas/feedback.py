from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


class FeedbackResponse(BaseModel):
    id: UUID
    answer_id: UUID
    user_id: str = Field(examples=["student@example.com"])
    question_set_id: str | None = Field(default=None, examples=["audio_001_216725"])
    question_id: str | None = Field(default=None, examples=["audio_001_216725_q1"])
    status: str = Field(examples=["completed"])
    score: int | None = Field(default=None, examples=[None])
    summary: str = Field(examples=["Stub feedback generated locally."])
    details: dict
    created_at: datetime
    updated_at: datetime
