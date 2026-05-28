# Server

Backend workspace for the Speaking Trainer project.

The server is being built as a lightweight microservice system with FastAPI, PostgreSQL, Kafka, and MinIO. The current implemented slice includes auth, question materials, answer uploads, server-side transcription, and rubric-based AI feedback: the gateway exposes public HTTP endpoints, `auth-service` owns users/JWT, `questions-service` reads metadata from `questions_db`, `answers-service` stores voice answer metadata in `answers_db`, `transcription-service` turns answer audio into text, `ai-feedback-service` stores feedback metadata in `ai_feedback_db`, and audio files are stored in MinIO.

## Documentation

- [Russian overview](README_RU.md)
- [Architecture](docs/architecture_RU.md)
- [Implementation order](docs/implementation_order_RU.md)
- [Tailscale local access](docs/tailscale_local_access_RU.md)

## Current State

Implemented locally:

- Docker Compose fragments for Postgres, Kafka, MinIO, init containers, gateway, and backend services.
- Separate logical Postgres databases: `auth_db`, `questions_db`, `answers_db`, `ai_feedback_db`.
- MinIO buckets for content assets and future user answers.
- Kafka topics for async answer processing.
- `gateway` as the only public HTTP entrypoint for the frontend.
- `auth-service` with registration, login, JWT, and current-user profile endpoints.
- `questions-service` with topic, question-set metadata, and interview audio endpoints.
- `answers-service` with voice answer upload to MinIO and metadata persistence in `answers_db`.
- `answers-service` outbox publisher for Kafka `answer.uploaded` and `answer.transcribed` events.
- `transcription-service` with Kafka consumer for `answer.uploaded`, OpenAI speech-to-text integration, and local `faster-whisper` fallback.
- `ai-feedback-service` with Kafka consumer for `answer.transcribed`, EGE interview rubric feedback persistence in `ai_feedback_db`, and outbox publisher for `feedback.created`.
- Separate local schema and seed SQL for question metadata.
- Seed tooling for local MP3 upload into MinIO.
- Local seed audio init image, so the audio import container does not install Python packages at runtime.
- FastAPI OpenAPI docs at `http://localhost:4000/docs`.

Not implemented yet:

- Audio retention cleanup after successful transcription.
- Real migrations.
- Frontend integration with the new gateway endpoints.

## Runtime Components

- `gateway` - public HTTP API for the frontend.
- `auth-service` - owns registration, login, JWT, and user profile data.
- `questions-service` - owns question metadata and question audio access.
- `answers-service` - owns answer metadata and user answer audio object keys.
- `transcription-service` - owns server-side speech-to-text for uploaded answer audio.
- `ai-feedback-service` - owns generated answer feedback and scoring results.
- `postgres` - local Postgres container with separate logical databases.
- `minio` - S3-compatible object storage for question and answer files.
- `kafka` - async event bus for answer processing.

## Public Auth API

Frontend should call auth only through the gateway:

```text
POST /api/auth/register
POST /api/auth/login
GET  /api/auth/me
```

`POST /api/auth/register` and `POST /api/auth/login` return a bearer JWT:

```json
{
  "access_token": "...",
  "token_type": "bearer"
}
```

`GET /api/auth/me` expects:

```text
Authorization: Bearer <access_token>
```

The internal auth service owns `auth_db.users`. The frontend must not call `auth-service` directly.

## Public Answers API

Frontend should upload voice answers only through the gateway:

```text
POST /api/answers
GET  /api/answers/{answer_id}
```

`POST /api/answers` accepts `multipart/form-data`:

```text
audio: file
question_set_id: string
question_id: string, optional
transcription: string, optional
```

If `Authorization: Bearer <access_token>` is present, gateway resolves the user through `auth-service`.
For local MVP without auth, gateway falls back to `X-Dev-User-Id` or `dev-user`.

Answer audio is stored in the `speaking-user-answers` bucket using an object key like:

```text
users/{user_id}/answers/{answer_id}/audio.webm
```

`answers_db.answers` stores metadata only: answer id, user namespace, question set, optional question id, object key, content type, size, transcription, status, and creation time.

After answer metadata is saved, `answers-service` writes an `answer.uploaded` event into `answers_db.outbox_events` in the same database transaction. A background publisher sends unpublished outbox events to Kafka topic `answer.uploaded` and marks them as published.

`transcription-service` consumes `answer.uploaded`, downloads the answer audio from MinIO, sends it to the configured STT provider, and writes the text back through `answers-service`. When transcription is saved, `answers-service` publishes `answer.transcribed`.

STT is selected with `TRANSCRIPTION_PROVIDER`: `auto` (default), `openai`, or `local`. In `auto`, the service uses OpenAI when `TRANSCRIPTION_OPENAI_API_KEY` is configured and falls back to local `faster-whisper` when the key is missing or OpenAI returns a rate-limit response. Local STT uses `TRANSCRIPTION_LOCAL_MODEL` (default `base.en`), `TRANSCRIPTION_LOCAL_DEVICE` (default `cpu`), and `TRANSCRIPTION_LOCAL_COMPUTE_TYPE` (default `int8`). Whisper model downloads are cached in the `transcription_hf_cache` Docker volume; optional `HF_TOKEN` can be set for higher HuggingFace Hub limits. Very short, quiet, or punctuation-only recordings are treated as `No speech detected` instead of an infrastructure failure.

## Public Feedback API

Frontend should read generated feedback only through the gateway:

```text
GET /api/feedback/answers/{answer_id}
```

`ai-feedback-service` creates rubric-based feedback after it consumes `answer.transcribed` from Kafka. It fetches answer metadata from `answers-service`, fetches question text from `questions-service`, evaluates the transcription by EGE interview criteria, and stores the result in `ai_feedback_db.feedback`.

The public feedback response is shaped for the frontend:

```json
{
  "answer_id": "uuid",
  "question_id": "audio_001_216725_q1",
  "question_number": 1,
  "question_text": "Is it easy for you to make friends?",
  "transcription": "Actually, it depends on the situation...",
  "total_score": 8,
  "max_score": 10,
  "criteria": {
    "communication": {
      "title": "Решение коммуникативной задачи (РКЗ)",
      "score": 3,
      "max_score": 4,
      "comment": "Ответ по теме, но можно добавить больше конкретики."
    },
    "organization": {
      "title": "Организация высказывания",
      "score": 1,
      "max_score": 1,
      "comment": "Ответ логичный и связный."
    },
    "language": {
      "title": "Языковое оформление",
      "score": 4,
      "max_score": 5,
      "comment": "Язык в целом понятен, есть небольшие ошибки."
    }
  },
  "recommendations": [
    "Добавьте конкретный пример.",
    "Используйте связки: because, also, for example."
  ]
}
```

If `AI_FEEDBACK_OPENAI_API_KEY` is set, the service calls OpenAI with a strict JSON schema. Without the key, local development still works through a deterministic rubric fallback. The service also writes a `feedback.created` event into `ai_feedback_db.outbox_events`; a background publisher sends it to Kafka topic `feedback.created`.

If feedback is not ready yet, the gateway returns `200` with `{"status":"pending"}` so the frontend can keep polling without treating it as a hard error.

## Public Question API

Frontend should call only the gateway:

```text
GET /health
GET /health/live
GET /api/status
GET /api/questions/topics
GET /api/questions/sets
GET /api/questions/{question_set_id}
GET /api/questions/{question_set_id}/audio
```

Text questions and full transcripts are stored in the database but are intentionally not returned to the frontend in the current interview-audio flow.
Question audio is streamed through the gateway; the gateway does not load the whole MP3 into memory before responding.
`GET /api/status` checks the readiness of the internal auth, questions, answers, transcription, and AI feedback services.

## Local Content

Local MP3 files are not committed to git. Configure the seed audio directory through:

```text
QUESTION_AUDIO_SOURCE_DIR=../question-audio
```

The seed upload stores audio in MinIO using SHA-256 based object keys. PostgreSQL stores metadata only.
`questions_db` stores the MinIO object key explicitly, so future task types can point to different asset layouts without changing repository code.
The local question database init runs schema first and seed data second:

```text
tools/seed/questions_schema.sql
tools/seed/questions_seed.sql
```

The local auth database init is:

```text
tools/seed/auth_schema.sql
```

The local answers database init is:

```text
tools/seed/answers_schema.sql
```

The local AI feedback database init is:

```text
tools/seed/ai_feedback_schema.sql
```

## Service Boundaries

Each service should own its own database and avoid direct reads from another service database.

Planned databases:

- `auth_db`
- `questions_db`
- `answers_db`
- `ai_feedback_db`

Kafka is planned for background work only. Ordinary frontend CRUD requests remain HTTP through the gateway.
