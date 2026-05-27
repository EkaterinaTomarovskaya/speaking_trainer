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


class QuestionDetail(BaseModel):
    id: str = Field(examples=["audio_001_216725_q1"])
    question_set_id: str = Field(examples=["audio_001_216725"])
    question_number: int | None = Field(default=None, examples=[1])
    text: str = Field(examples=["Is it easy for you to make friends?"])
