# Server

Backend workspace для проекта Speaking Trainer.

Сервер постепенно строится как легкая микросервисная система на FastAPI, PostgreSQL, Kafka и MinIO. Текущий рабочий срез уже включает авторизацию, материалы заданий и загрузку ответов: `gateway` отдает публичное HTTP API, `auth-service` владеет пользователями и JWT, `questions-service` читает метаданные из `questions_db`, `answers-service` хранит metadata голосовых ответов в `answers_db`, а аудиофайлы лежат в MinIO.

## Документация

- [Архитектура](docs/architecture_RU.md)
- [Порядок реализации](docs/implementation_order_RU.md)
- [Доступ через Tailscale](docs/tailscale_local_access_RU.md)

## Текущее состояние

Уже есть локально:

- Docker Compose-фрагменты для Postgres, Kafka, MinIO, init-контейнеров, gateway, auth-service и questions-service.
- Отдельные логические базы Postgres: `auth_db`, `questions_db`, `answers_db`, `ai_feedback_db`.
- `auth-service` с регистрацией, логином, JWT и получением текущего пользователя.
- `questions-service` с темами, metadata question sets и interview-аудио.
- `answers-service` с загрузкой голосового ответа в MinIO и metadata в `answers_db`.
- `answers-service` outbox publisher для Kafka-событий `answer.uploaded`.
- MinIO buckets для материалов заданий и будущих ответов пользователей.
- Kafka topics для будущей фоновой обработки ответов.
- `gateway` как единственная публичная HTTP-точка входа для frontend.
- FastAPI OpenAPI документация на `http://localhost:4000/docs`.

Пока не реализовано:

- AI feedback service.
- Полноценные миграции.
- Kafka publish/consume в коде приложений.
- Полная интеграция frontend со всеми новыми gateway endpoints.

## Runtime-компоненты

- `gateway` - публичное HTTP API для frontend.
- `auth-service` - владеет регистрацией, логином, JWT и профилем пользователя.
- `questions-service` - владеет метаданными заданий и доступом к аудио заданий.
- `answers-service` - владеет metadata ответов и MinIO object keys аудиоответов.
- `postgres` - локальный Postgres-контейнер с отдельными логическими БД.
- `minio` - S3-compatible object storage для файлов заданий и ответов.
- `kafka` - асинхронная шина событий для будущей обработки ответов.

Позже планируются:

- `answers-service` - попытки ответов, metadata аудиозагрузок, MinIO object keys.
- `ai-feedback-service` - AI-фидбек и оценивание загруженных ответов.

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
`GET /api/status` проверяет readiness внутренних `auth-service` и `questions-service`.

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

## Границы сервисов

Каждый сервис должен владеть своей БД и не читать напрямую БД другого сервиса.

Базы:

- `auth_db`
- `questions_db`
- `answers_db`
- `ai_feedback_db`

Kafka нужна для фоновой работы. Обычные frontend CRUD-запросы остаются HTTP-запросами через gateway.
