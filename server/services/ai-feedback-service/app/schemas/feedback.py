from uuid import UUID

from pydantic import BaseModel, Field


class CriterionFeedback(BaseModel):
    title: str
    score: int
    max_score: int
    comment: str


class FeedbackCriteria(BaseModel):
    communication: CriterionFeedback
    organization: CriterionFeedback
    language: CriterionFeedback


class FeedbackResponse(BaseModel):
    answer_id: UUID
    question_id: str | None = Field(examples=["audio_001_216725_q1"])
    question_number: int | None = Field(examples=[1])
    question_text: str = Field(examples=["Is it easy for you to make friends?"])
    transcription: str = Field(examples=["Actually, it depends on the situation..."])
    total_score: int = Field(ge=0, le=10, examples=[8])
    max_score: int = Field(examples=[10])
    criteria: FeedbackCriteria
    recommendations: list[str] = Field(
        examples=[["Add a concrete example.", "Use more linking words."]],
    )
