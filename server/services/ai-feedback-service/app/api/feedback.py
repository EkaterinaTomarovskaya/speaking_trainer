from uuid import UUID

from fastapi import APIRouter, HTTPException

from app.infrastructure.feedback_repository import get_feedback_by_answer_id
from app.schemas.feedback import FeedbackResponse

feedback_router = APIRouter(tags=["feedback"])


@feedback_router.get(
    "/feedback/answers/{answer_id}",
    response_model=FeedbackResponse,
    summary="Get feedback for answer",
    description="Returns rubric-based EGE interview feedback for a previously uploaded answer.",
)
def get_feedback_for_answer(answer_id: UUID):
    feedback = get_feedback_by_answer_id(answer_id)
    if feedback is None:
        raise HTTPException(status_code=404, detail="Feedback not found")
    return feedback
