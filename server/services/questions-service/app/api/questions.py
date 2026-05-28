from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse

from app.infrastructure.questions_repository import (
    get_question,
    get_question_set,
    get_question_set_audio,
    list_question_sets,
    list_topics,
)
from app.schemas.questions import (
    QuestionDetail,
    QuestionSetDetail,
    QuestionSetSummary,
    QuestionTopic,
)
from app.infrastructure.storage import get_audio_object

questions_router = APIRouter(tags=["questions"])

@questions_router.get("/topics", response_model=list[QuestionTopic])
def get_questions_topics():
    return list_topics()

@questions_router.get("/question-sets", response_model=list[QuestionSetSummary])
def get_question_sets():
    return list_question_sets()

@questions_router.get(
    "/question-sets/{question_set_id}",
    response_model=QuestionSetDetail,
)
def get_question_set_topics(question_set_id: str):
    question_set = get_question_set(question_set_id)
    if question_set is None:
        raise HTTPException(status_code=404, detail="Question set not found")
    return question_set


@questions_router.get(
    "/questions/{question_id}",
    response_model=QuestionDetail,
    include_in_schema=False,
)
def get_question_detail(question_id: str):
    question = get_question(question_id)
    if question is None:
        raise HTTPException(status_code=404, detail="Question not found")
    return question


@questions_router.get("/question-sets/{question_set_id}/audio")
def get_question_set_audio_file(question_set_id: str):
    audio = get_question_set_audio(question_set_id)
    if audio is None:
        raise HTTPException(status_code=404, detail="Question set audio not found")

    audio_object = get_audio_object(audio["object_key"])

    def stream_audio():
        try:
            yield from audio_object.stream(32 * 1024)
        finally:
            audio_object.close()
            audio_object.release_conn()

    return StreamingResponse(
        stream_audio(),
        media_type="audio/mpeg",
        headers={
            "Content-Disposition": f'inline; filename="{audio["source_audio_file"]}"',
        },
    )
