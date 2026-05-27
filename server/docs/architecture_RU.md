# Архитектура Server

Backend строится как легкая микросервисная система. На первом этапе намеренно не добавляем тяжелые production-компоненты: Consul, gRPC, KeyDB, Tarantool, Ansible, Kafka Connect и OpenSearch.

## Компоненты

Уже реализованы:

- `gateway` - единая публичная HTTP-точка входа для frontend.
- `auth-service` - регистрация, логин, JWT, профиль пользователя.
- `questions-service` - темы ЕГЭ speaking, metadata question sets и interview-аудио.
- `answers-service` - загрузка голосовых ответов, metadata ответов, MinIO object keys, outbox для Kafka-событий.
- `transcription-service` - Kafka consumer для `answer.uploaded`, STT аудиоответов и запись транскрипции через `answers-service`.
- `ai-feedback-service` - Kafka consumer для `answer.transcribed`, оценка ответа по критериям ЕГЭ, `ai_feedback_db` и outbox для `feedback.created`.
- `postgres` - один локальный контейнер Postgres с отдельными логическими БД под сервисы.
- `minio` - S3-compatible object storage для файлов заданий и будущих ответов.
- `kafka` - асинхронная шина событий для обработки ответов.

## Структура директорий

```text
server/
  compose/                 # Docker Compose-фрагменты.
    infrastructure.yml     # MinIO.
    messaging.yml          # Kafka.
    databases.yml          # Postgres.
    init.yml               # Одноразовые init-контейнеры.
    init/                  # SQL для первичного init Postgres volume.

  gateway/                 # Публичный API gateway.

  services/
    auth-service/          # Пользователи и авторизация.
    questions-service/     # Каталог заданий и аудио вопросов.
    answers-service/       # Ответы пользователей и metadata аудиозаписей.
    transcription-service/ # STT для пользовательских аудиоответов.
    ai-feedback-service/   # AI-фидбек и оценка ответов по критериям ЕГЭ.

  tools/
    seed/                  # Локальные schema/seed/import инструменты.
```

## Границы сервисов

Каждый сервис владеет своими данными и не ходит напрямую в БД другого сервиса.

Базы:

- `auth_db` - пользователи и данные авторизации.
- `questions_db` - темы, question sets, текстовые вопросы, таймкоды и object keys аудио заданий.
- `answers_db` - ответы пользователей, metadata аудиозаписей, транскрипции и outbox `answer.uploaded`/`answer.transcribed`.
- `ai_feedback_db` - результаты AI-фидбека и outbox `feedback.created`.

В локальной разработке это один Postgres-контейнер, но логически базы разделены. Это удобно для MVP и не ломает будущий переход к разным Postgres-инстансам.

## Gateway

Frontend должен ходить только в `gateway`.

Публичные auth endpoints:

```text
POST /api/auth/register
POST /api/auth/login
GET  /api/auth/me
```

Публичные question endpoints:

```text
GET /api/questions/topics
GET /api/questions/sets
GET /api/questions/{question_set_id}
GET /api/questions/{question_set_id}/audio
```

Публичные answers endpoints:

```text
POST /api/answers
GET  /api/answers/{answer_id}
```

Публичные feedback endpoints:

```text
GET /api/feedback/answers/{answer_id}
```

`GET /api/status` проверяет readiness внутренних `auth-service`, `questions-service`, `answers-service`, `transcription-service` и `ai-feedback-service`.

## Хранение файлов

MinIO используется как файловое хранилище. Postgres хранит только метаданные и object keys.

Buckets:

- `speaking-content-assets` - файлы заданий: аудио, картинки и будущие материалы разных типов заданий.
- `speaking-user-answers` - будущие аудиоответы пользователей.

Для текущего локального этапа реализован interview-audio flow:

```text
frontend
  -> gateway
  -> questions-service
  -> questions_db metadata
  -> MinIO question audio
```

Для ответов пользователей:

```text
frontend
  -> gateway
  -> answers-service
  -> answers_db metadata
  -> MinIO user answer audio
  -> answers_db outbox_events
  -> Kafka answer.uploaded
  -> transcription-service
  -> answers-service transcription update
  -> answers_db outbox_events
  -> Kafka answer.transcribed
  -> ai-feedback-service
  -> answers-service answer metadata
  -> questions-service question text
  -> ai_feedback_db feedback
  -> ai_feedback_db outbox_events
  -> Kafka feedback.created
```

На MVP для пользовательских ответов используется один bucket `speaking-user-answers`, а разделение по пользователям делается через object key namespace:

```text
users/{user_id}/answers/{answer_id}/audio.webm
```

`questions_db` хранит `audio_object_key` явно. Это лучше, чем собирать путь к файлу в коде из SHA-256: позже разные типы заданий смогут использовать разные layouts в MinIO без переписывания repository-слоя.

Gateway стримит аудио из `questions-service`, а не загружает весь MP3 в память перед ответом.

## Healthchecks

Для локального этапа healthchecks разделены по смыслу:

- `/health/live` - процесс приложения жив.
- `/health/ready` у `auth-service` - доступна `auth_db`.
- `/health/ready` у `questions-service` - доступны Postgres и MinIO content bucket.
- `/health/ready` у `answers-service` - доступны Postgres и MinIO answers bucket.
- `/health/ready` у `transcription-service` - доступны Kafka, MinIO answers bucket и `answers-service`.
- `/health/ready` у `ai-feedback-service` - доступна `ai_feedback_db`.
- `/api/status` у gateway - показывает готовность внутренних зависимостей.

## Асинхронный flow

Kafka используется только для фоновой обработки, а не для обычных frontend CRUD-запросов.

Текущий flow:

```text
frontend
  -> gateway
  -> answers-service
  -> MinIO audio upload
  -> Kafka: answer.uploaded
  -> transcription-service
  -> Kafka: answer.transcribed
  -> ai-feedback-service
  -> Kafka: feedback.created
```

HTTP остается публичным request/response API. Kafka нужна для медленной или повторяемой фоновой работы: транскрибации, оценивания и генерации AI-фидбека.

Для надежности `answers-service` не публикует событие только "из памяти" после upload. Он сначала сохраняет ответ и событие в `answers_db` в одной транзакции, затем фоновый publisher отправляет outbox-события в Kafka. Если Kafka временно недоступна, событие остается в БД и будет опубликовано позже.

`transcription-service` не пишет напрямую в `answers_db`: он обновляет транскрипцию через HTTP endpoint `answers-service`. После этого `answers-service` публикует `answer.transcribed` через свой outbox.

`ai-feedback-service` работает так же: после обработки `answer.transcribed` он получает контекст через HTTP у `answers-service` и `questions-service`, сохраняет feedback и событие `feedback.created` в `ai_feedback_db` в одной транзакции, а отдельный publisher доставляет событие в Kafka.
