from pydantic import BaseModel, Field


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


class QuestionDetail(BaseModel):
    id: str = Field(examples=["audio_001_216725_q1"])
    question_set_id: str = Field(examples=["audio_001_216725"])
    question_number: int | None = Field(default=None, examples=[1])
    text: str = Field(examples=["Is it easy for you to make friends?"])
