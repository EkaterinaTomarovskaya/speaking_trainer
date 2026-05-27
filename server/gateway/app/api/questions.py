import httpx
from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.settings import get_settings

questions_router = APIRouter(
    prefix="/api/questions",
    tags=["questions"],
)

settings = get_settings()


async def request_json(path: str):
    try:
        async with httpx.AsyncClient(timeout=5) as client:
            response = await client.get(f"{settings.questions_service_url}{path}")
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Questions service is unavailable: {exc.__class__.__name__}",
        ) from exc

    if response.is_error:
        raise HTTPException(status_code=response.status_code, detail=response.text)
    return response.json()


class QuestionTopic(BaseModel):
    id: str = Field(examples=["summer_part_time_jobs_for_teenagers"])
    title: str = Field(examples=["Summer part-time jobs for teenagers"])


class QuestionSetSummary(BaseModel):
    id: str = Field(examples=["audio_001_216725"])
    task_type: str = Field(examples=["interview"])
    topic_id: str = Field(examples=["summer_part_time_jobs_for_teenagers"])
    topic: str = Field(examples=["Summer part-time jobs for teenagers"])
    intro: str = Field(
        examples=[
            "Hello, everybody. It's the Teenagers Around the World channel..."
        ]
    )
    audio_url: str = Field(examples=["/api/questions/audio_001_216725/audio"])


class QuestionTiming(BaseModel):
    id: str = Field(examples=["audio_001_216725_q1"])
    starts_at_seconds: float = Field(
        examples=[24.1],
        description="Time when the interviewer starts speaking this question in the audio.",
    )
    answer_starts_at_seconds: float = Field(
        examples=[28.2],
        description="Time when the interviewer finishes this question and the answer pause starts.",
    )


class QuestionSetDetail(QuestionSetSummary):
    question_timings: list[QuestionTiming] = Field(
        description=(
            "Audio timing metadata for each interviewer question. "
            "Question text is intentionally not returned in the current audio-first flow."
        ),
    )


@questions_router.get(
    "/topics",
    response_model=list[QuestionTopic],
    summary="List question topics",
    description="Returns topic groups for EGE speaking interview materials.",
)
async def get_questions_topics():
    return await request_json("/topics")


@questions_router.get(
    "/sets",
    response_model=list[QuestionSetSummary],
    summary="List interview question sets",
    description=(
        "Returns available interview audio sets. "
        "Text questions are intentionally not returned in this endpoint."
    ),
)
async def get_question_sets():
    return await request_json("/question-sets")


@questions_router.get(
    "/{question_set_id}",
    response_model=QuestionSetDetail,
    summary="Get interview question set metadata",
    description=(
        "Returns metadata, audio URL, and question timing markers for one interview set. "
        "Text questions and full transcript are intentionally hidden for the current frontend flow. "
        "`starts_at_seconds` is when interviewer speech starts; "
        "`answer_starts_at_seconds` is when the answer pause starts."
    ),
)
async def get_question_set_topics(question_set_id: str):
    return await request_json(f"/question-sets/{question_set_id}")


@questions_router.get(
    "/{question_set_id}/audio",
    summary="Get interview audio",
    description=(
        "Returns the full interview mp3 file. "
        "The recording already contains interviewer speech and pauses for user answers."
    ),
    responses={
        200: {
            "description": "MP3 audio stream",
            "content": {
                "audio/mpeg": {
                    "example": "binary mp3 content"
                }
            },
        },
        404: {
            "description": "Question set or audio not found",
        },
    },
)
async def get_question_set_audio(question_set_id: str):
    client = httpx.AsyncClient(timeout=None)
    try:
        response = await client.send(
            client.build_request(
                "GET",
                f"{settings.questions_service_url}/question-sets/{question_set_id}/audio",
            ),
            stream=True,
        )
    except httpx.HTTPError as exc:
        await client.aclose()
        raise HTTPException(
            status_code=502,
            detail=f"Questions service is unavailable: {exc.__class__.__name__}",
        ) from exc

    if response.is_error:
        error_text = await response.aread()
        await response.aclose()
        await client.aclose()
        raise HTTPException(
            status_code=response.status_code,
            detail=error_text.decode("utf-8", errors="replace"),
        )

    async def stream_audio():
        try:
            async for chunk in response.aiter_bytes():
                yield chunk
        finally:
            await response.aclose()
            await client.aclose()

    return StreamingResponse(
        stream_audio(),
        media_type=response.headers.get("content-type", "audio/mpeg"),
        headers={
            "Content-Disposition": response.headers.get(
                "content-disposition",
                "inline",
            ),
        },
    )
