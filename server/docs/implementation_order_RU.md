# Порядок реализации

Рекомендуемый порядок шагов:

1. Добавить минимальные Docker Compose-файлы для Postgres, Kafka, MinIO и сети.
2. Добавить init-скрипты для логических БД, Kafka topics и MinIO buckets.
3. Добавить skeleton gateway с `GET /health` и `GET /api/status`.
4. Добавить `questions-service` и подключить frontend к interview-аудио через gateway.
5. Добавить `auth-service` и публичные `/api/auth/*` endpoints через gateway.
6. Добавить `answers-service` с загрузкой аудиоответа в MinIO и metadata в `answers_db`.
7. Добавить outbox и Kafka-событие `answer.uploaded`.
8. Добавить `transcription-service`, который читает `answer.uploaded` и сохраняет транскрипцию.
9. Добавить `answer.transcribed` и запускать `ai-feedback-service` только после готовой транскрипции.

## Текущий этап

Текущий рабочий срез уже закрывает инфраструктуру, questions-service, базовый auth-service, MVP answers-service и ai-feedback-service:

- Postgres DB: `auth_db`, `questions_db`, `answers_db`, `ai_feedback_db`.
- Kafka topics: `answer.uploaded`, `answer.transcribed`, `feedback.created`.
- MinIO buckets: `speaking-content-assets`, `speaking-user-answers`.
- Gateway endpoints для auth, тем, question sets, interview-аудио, answers и feedback.
- `auth-service`, который читает/пишет `auth_db.users` и выдает JWT.
- `questions-service`, который читает `questions_db` и отдает аудио из MinIO.
- `answers-service`, который кладет аудиоответы в MinIO и пишет metadata в `answers_db.answers`.
- `answers-service` outbox publisher, который отправляет `answer.uploaded` и `answer.transcribed` в Kafka.
- `transcription-service`, который читает `answer.uploaded`, скачивает аудио из MinIO и сохраняет транскрипцию через `answers-service`.
- `ai-feedback-service`, который читает `answer.transcribed`, получает контекст ответа и вопроса через HTTP, создает feedback по критериям ЕГЭ в `ai_feedback_db.feedback` и публикует `feedback.created` через outbox.
- Отдельные `auth_schema.sql`, `answers_schema.sql`, `ai_feedback_schema.sql`, `questions_schema.sql` и `questions_seed.sql` для локальной разработки.
- Seed audio init-контейнер для загрузки MP3 в MinIO.
- Readiness healthchecks:
  - `auth-service`: Postgres auth DB.
  - `questions-service`: Postgres questions DB + MinIO bucket.
  - `answers-service`: Postgres answers DB + MinIO answers bucket.
  - `transcription-service`: Kafka + MinIO answers bucket + answers-service.
  - `ai-feedback-service`: Postgres AI feedback DB.
  - `gateway`: внутренние зависимости через `/api/status`.

Следующий практический шаг: настроить реальный `TRANSCRIPTION_OPENAI_API_KEY` локально и добавить cleanup аудио после успешной транскрибации.

Минимальный MVP для answers-service:

- `POST /api/answers` или `POST /api/answers/{answer_id}/audio` через gateway.
- Принимать аудиозапись с frontend как multipart upload.
- Сохранять файл в MinIO bucket `speaking-user-answers`.
- В `answers_db` хранить metadata: `answer_id`, `user_id`, `question_set_id`, `audio_object_key`, `status`, `transcription`.
- На первом этапе не делать отдельный bucket на каждого пользователя. Достаточно одного bucket и object key вида `users/{user_id}/answers/{answer_id}/audio.webm`.

Минимальный MVP для ai-feedback-service:

- Читать `answer.transcribed` из Kafka.
- Создавать feedback по `answer_id` идемпотентно.
- Возвращать JSON с `total_score`, `max_score`, критериями `communication`, `organization`, `language` и рекомендациями.
- Если `AI_FEEDBACK_OPENAI_API_KEY` задан, использовать OpenAI со строгой JSON-схемой; если ключа нет, использовать локальный fallback для разработки.
- Хранить результат в `ai_feedback_db.feedback`.
- Публиковать `feedback.created` через outbox.

## Принцип

Двигаемся маленькими шагами: сначала инфраструктурный каркас, потом один рабочий сервис, затем связь между сервисами. Общие helpers и contracts добавляем только когда появляется реальная потребность, а не заранее.
