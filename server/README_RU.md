# Server

Backend workspace для проекта Speaking Trainer.

Сервер постепенно строится как легкая микросервисная система на FastAPI, PostgreSQL, Kafka и MinIO. Сейчас реализован первый рабочий срез по материалам заданий: `gateway` отдает публичное HTTP API, `questions-service` читает метаданные из `questions_db`, а аудио заданий хранится в MinIO.

## Документация

- [Архитектура](docs/architecture_RU.md)
- [Порядок реализации](docs/implementation_order_RU.md)
- [Доступ через Tailscale](docs/tailscale_local_access_RU.md)

## Текущее состояние

Уже есть локально:

- Docker Compose-фрагменты для Postgres, Kafka, MinIO, init-контейнеров, gateway и questions-service.
- Отдельные логические базы Postgres: `auth_db`, `questions_db`, `answers_db`, `ai_feedback_db`.
- MinIO buckets для материалов заданий и будущих ответов пользователей.
- Kafka topics для будущей фоновой обработки ответов.
- `gateway` как единственная публичная HTTP-точка входа для frontend.
- `questions-service` с эндпоинтами тем, метаданных question set и interview-аудио.
- Отдельные локальные SQL-файлы для схемы и seed-данных заданий.
- Seed-инструменты для загрузки локальных MP3 в MinIO.
- Локальный seed audio init image, поэтому контейнер импорта аудио не ставит Python-пакеты во время запуска.
- FastAPI OpenAPI документация на `http://localhost:4000/docs`.

Пока не реализовано:

- Auth service.
- Answers service.
- AI feedback service.
- Полноценные миграции.
- Kafka publish/consume в коде приложений.
- Подключение frontend к новым gateway endpoints.

## Runtime-компоненты

- `gateway` - публичное HTTP API для frontend.
- `questions-service` - владеет метаданными заданий и доступом к аудио заданий.
- `postgres` - локальный Postgres с отдельными логическими БД.
- `minio` - S3-compatible object storage для файлов заданий и ответов.
- `kafka` - асинхронная шина событий для будущей обработки ответов.

Позже планируются:

- `auth-service` - регистрация, логин, JWT, профиль пользователя.
- `answers-service` - попытки ответов, метаданные аудиозагрузок, MinIO object keys.
- `ai-feedback-service` - AI-фидбек и оценивание загруженных ответов.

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
`GET /api/status` проверяет readiness внутреннего `questions-service`.

## Локальный контент

Локальные MP3-файлы не коммитятся в git. Директория с исходными аудио задается через:

```text
QUESTION_AUDIO_SOURCE_DIR=../question-audio
```

Seed-загрузка кладет аудио в MinIO по SHA-256 object key. В PostgreSQL хранятся только метаданные.
`questions_db` хранит MinIO object key явно, чтобы будущие типы заданий могли использовать другой layout assets без переписывания repository-кода.
Локальный init базы вопросов запускает сначала схему, затем seed-данные:

```text
tools/seed/questions_schema.sql
tools/seed/questions_seed.sql
```

## Границы сервисов

Каждый сервис должен владеть своей БД и не читать напрямую БД другого сервиса.

Планируемые базы:

- `auth_db`
- `questions_db`
- `answers_db`
- `ai_feedback_db`

Kafka нужна для фоновой работы. Обычные frontend CRUD-запросы остаются HTTP-запросами через gateway.
