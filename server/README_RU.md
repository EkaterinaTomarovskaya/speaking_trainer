# Server

Backend workspace для проекта Speaking Trainer.

Сервер постепенно строится как легкая микросервисная система на FastAPI, PostgreSQL, Kafka и MinIO. Текущий рабочий срез уже включает авторизацию, материалы заданий, загрузку ответов, серверную транскрибацию и AI-фидбек по критериям ЕГЭ: `gateway` отдает публичное HTTP API, `auth-service` владеет пользователями и JWT, `questions-service` читает метаданные из `questions_db`, `answers-service` хранит metadata голосовых ответов в `answers_db`, `transcription-service` превращает аудиоответ в текст, `ai-feedback-service` хранит feedback в `ai_feedback_db`, а аудиофайлы лежат в MinIO.

## Документация

- [Архитектура](docs/architecture_RU.md)
- [Порядок реализации](docs/implementation_order_RU.md)
- [Доступ через Tailscale](docs/tailscale_local_access_RU.md)

## Текущее состояние

Уже есть локально:

- Docker Compose-фрагменты для Postgres, Kafka, MinIO, init-контейнеров, gateway и backend-сервисов.
- Отдельные логические базы Postgres: `auth_db`, `questions_db`, `answers_db`, `ai_feedback_db`.
- `auth-service` с регистрацией, логином, JWT и получением текущего пользователя.
- `questions-service` с темами, metadata question sets и interview-аудио.
- `answers-service` с загрузкой голосового ответа в MinIO и metadata в `answers_db`.
- `answers-service` outbox publisher для Kafka-событий `answer.uploaded` и `answer.transcribed`.
- `transcription-service`, который читает `answer.uploaded`, скачивает аудио из MinIO и делает STT через OpenAI или локальный `faster-whisper`.
- `ai-feedback-service`, который читает `answer.transcribed` из Kafka, создает feedback по критериям ЕГЭ в `ai_feedback_db` и публикует `feedback.created` через outbox.
- MinIO buckets для материалов заданий и будущих ответов пользователей.
- Kafka topics для фоновой обработки ответов.
- `gateway` как единственная публичная HTTP-точка входа для frontend.
- FastAPI OpenAPI документация на `http://localhost:4000/docs`.

Пока не реализовано:

- Cleanup аудио после успешной транскрибации.
- Полноценные миграции.
- Полная интеграция frontend со всеми новыми gateway endpoints.

## Runtime-компоненты

- `gateway` - публичное HTTP API для frontend.
- `auth-service` - владеет регистрацией, логином, JWT и профилем пользователя.
- `questions-service` - владеет метаданными заданий и доступом к аудио заданий.
- `answers-service` - владеет metadata ответов и MinIO object keys аудиоответов.
- `transcription-service` - владеет серверной транскрибацией аудиоответов.
- `ai-feedback-service` - владеет результатами фидбека и будущими оценками ответов.
- `postgres` - локальный Postgres-контейнер с отдельными логическими БД.
- `minio` - S3-compatible object storage для файлов заданий и ответов.
- `kafka` - асинхронная шина событий для обработки ответов.

## Public Auth API

Frontend должен ходить в auth только через gateway:

```text
POST /api/auth/register
POST /api/auth/login
GET  /api/auth/me
```

`POST /api/auth/register` и `POST /api/auth/login` возвращают bearer JWT:

```json
{
  "access_token": "...",
  "token_type": "bearer"
}
```

`GET /api/auth/me` требует header:

```text
Authorization: Bearer <access_token>
```

Внутренний `auth-service` владеет таблицей `auth_db.users`. Frontend не должен ходить в `auth-service` напрямую.

## Public Answers API

Frontend должен загружать голосовые ответы только через gateway:

```text
POST /api/answers
GET  /api/answers/{answer_id}
```

`POST /api/answers` принимает `multipart/form-data`:

```text
audio: file
question_set_id: string
question_id: string, optional
transcription: string, optional
```

Если есть `Authorization: Bearer <access_token>`, gateway определяет пользователя через `auth-service`.
Для локального MVP без auth gateway использует `X-Dev-User-Id` или `dev-user`.

Аудио ответа хранится в bucket `speaking-user-answers` по object key вида:

```text
users/{user_id}/answers/{answer_id}/audio.webm
```

`answers_db.answers` хранит только metadata: id ответа, user namespace, question set, optional question id, object key, content type, размер, transcription, status и дату создания.

После сохранения metadata ответа `answers-service` в той же транзакции пишет событие `answer.uploaded` в `answers_db.outbox_events`. Фоновый publisher отправляет неопубликованные события в Kafka topic `answer.uploaded` и помечает их как опубликованные.

`transcription-service` читает `answer.uploaded`, скачивает аудио ответа из MinIO, отправляет его в STT-провайдер и сохраняет текст обратно через `answers-service`. После сохранения транскрипции `answers-service` публикует `answer.transcribed`.

STT выбирается через `TRANSCRIPTION_PROVIDER`: `auto` (по умолчанию), `openai` или `local`. В режиме `auto` сервис использует OpenAI, если задан `TRANSCRIPTION_OPENAI_API_KEY`, и переключается на локальный `faster-whisper`, если ключа нет или OpenAI вернул rate limit. Локальная транскрибация настраивается через `TRANSCRIPTION_LOCAL_MODEL` (по умолчанию `base.en`), `TRANSCRIPTION_LOCAL_DEVICE` (по умолчанию `cpu`) и `TRANSCRIPTION_LOCAL_COMPUTE_TYPE` (по умолчанию `int8`). Whisper-модели кэшируются в Docker volume `transcription_hf_cache`; опционально можно задать `HF_TOKEN`, чтобы поднять лимиты HuggingFace Hub. Слишком короткие, тихие или состоящие только из пунктуации записи обрабатываются как `No speech detected`, а не как инфраструктурная поломка.

## Public Feedback API

Frontend должен читать фидбек только через gateway:

```text
GET /api/feedback/answers/{answer_id}
```

Сейчас `ai-feedback-service` создает feedback по критериям ЕГЭ после получения `answer.transcribed` из Kafka. Он берет metadata ответа из `answers-service`, текст вопроса из `questions-service`, оценивает транскрипцию и сохраняет результат в `ai_feedback_db.feedback`.

Ответ для frontend:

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

Если задан `AI_FEEDBACK_OPENAI_API_KEY`, сервис обращается к OpenAI и требует строгий JSON. Без ключа локальная разработка продолжает работать через детерминированный fallback по рубрике. Сервис также пишет событие `feedback.created` в `ai_feedback_db.outbox_events`, а фоновый publisher отправляет его в Kafka topic `feedback.created`.

Если фидбек еще не готов, gateway вернет `200` с `{"status":"pending"}`, чтобы frontend мог продолжать polling без жесткой ошибки.

## Public Question API

Frontend должен ходить только в gateway:

```text
GET /health
GET /health/live
GET /api/status
GET /api/questions/topics
GET /api/questions/sets
GET /api/questions/{question_set_id}
GET /api/questions/{question_set_id}/audio
```

Текстовые вопросы и полный transcript хранятся в БД, но в текущем interview-audio flow намеренно не возвращаются на frontend.
Аудио заданий стримится через gateway: gateway не загружает весь MP3 в память перед ответом.
`GET /api/status` проверяет readiness внутренних `auth-service`, `questions-service`, `answers-service`, `transcription-service` и `ai-feedback-service`.

## Локальный контент

Локальные MP3-файлы не коммитятся в git. Директория с исходными аудио задается через:

```text
QUESTION_AUDIO_SOURCE_DIR=../question-audio
```

Seed-загрузка кладет аудио в MinIO по SHA-256 object key. PostgreSQL хранит только метаданные.
`questions_db` хранит MinIO object key явно, чтобы будущие типы заданий могли использовать другой layout assets без переписывания repository-кода.

Локальный init базы вопросов запускает сначала схему, затем seed-данные:

```text
tools/seed/questions_schema.sql
tools/seed/questions_seed.sql
```

Локальный init базы авторизации:

```text
tools/seed/auth_schema.sql
```

Локальный init базы ответов:

```text
tools/seed/answers_schema.sql
```

Локальный init базы AI-фидбека:

```text
tools/seed/ai_feedback_schema.sql
```

## Границы сервисов

Каждый сервис должен владеть своей БД и не читать напрямую БД другого сервиса.

Базы:

- `auth_db`
- `questions_db`
- `answers_db`
- `ai_feedback_db`

Kafka нужна для фоновой работы. Обычные frontend CRUD-запросы остаются HTTP-запросами через gateway.
