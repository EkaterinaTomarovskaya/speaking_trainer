# Порядок реализации

Рекомендуемый порядок следующих шагов:

1. Добавить минимальные Docker Compose-файлы для Postgres, Kafka, MinIO и сети.
2. Добавить init-скрипты для логических БД, Kafka topics и MinIO buckets.
3. Добавить skeleton gateway с `GET /health` и `GET /api/status`.
4. Добавить `questions-service` и подключить frontend к interview-аудио через gateway.
5. Добавить `auth-service` и публичные `/api/auth/*` endpoints через gateway.
6. Добавить `answers-service` с загрузкой аудиоответа в MinIO и metadata в `answers_db`.
7. Добавить outbox и Kafka-событие `answer.uploaded`.
8. Добавить `ai-feedback-service` как stub consumer.

## Текущий этап

Текущий рабочий срез уже закрывает инфраструктуру, questions-service, базовый auth-service и MVP answers-service:

- Postgres DB: `auth_db`, `questions_db`, `answers_db`, `ai_feedback_db`.
- Kafka topics: `answer.uploaded`, `feedback.created`.
- MinIO buckets: `speaking-content-assets`, `speaking-user-answers`.
- Gateway endpoints для auth, тем, question sets и interview-аудио.
- `auth-service`, который читает/пишет `auth_db.users` и выдает JWT.
- `questions-service`, который читает `questions_db` и отдает аудио из MinIO.
- `answers-service`, который кладет аудиоответы в MinIO и пишет metadata в `answers_db.answers`.
- `answers-service` outbox publisher, который отправляет `answer.uploaded` в Kafka.
- Отдельные `auth_schema.sql`, `answers_schema.sql`, `questions_schema.sql` и `questions_seed.sql` для локальной разработки.
- Seed audio init-контейнер для загрузки MP3 в MinIO.
- Readiness healthchecks:
  - `auth-service`: Postgres auth DB.
  - `questions-service`: Postgres questions DB + MinIO bucket.
  - `answers-service`: Postgres answers DB + MinIO answers bucket.
  - `gateway`: внутренние зависимости через `/api/status`.

Следующий практический шаг: связать `answers-service` с Kafka/outbox или начать `ai-feedback-service` stub.

Минимальный MVP для answers-service:

- `POST /api/answers` или `POST /api/answers/{answer_id}/audio` через gateway.
- Принимать аудиозапись с frontend как multipart upload.
- Сохранять файл в MinIO bucket `speaking-user-answers`.
- В `answers_db` хранить metadata: `answer_id`, `user_id`, `question_set_id`, `audio_object_key`, `status`, `transcription`.
- На первом этапе не делать отдельный bucket на каждого пользователя. Достаточно одного bucket и object key вида `users/{user_id}/answers/{answer_id}/audio.webm`.

## Принцип

Двигаемся маленькими шагами: сначала инфраструктурный каркас, потом один рабочий сервис, затем связь между сервисами. Общие helpers и contracts добавляем только когда появляется реальная потребность, а не заранее.
