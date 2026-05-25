# Порядок Реализации

Рекомендуемый порядок следующих шагов:

1. Добавить минимальные Docker Compose-файлы для Postgres, Kafka, MinIO и сети.
2. Добавить init-скрипты для логических БД, Kafka topics и MinIO buckets.
3. Добавить skeleton gateway с `GET /health` и `GET /api/status`.
4. Добавлять сервисы по одному, начиная с `questions-service`.
5. Добавить seed/import tooling, когда источник контента будет финализирован.
6. Добавить `answers-service` с метаданными загрузки в MinIO.
7. Добавить Kafka-событие `answer.uploaded`.
8. Добавить `ai-feedback-service` как stub consumer.

## Текущий Этап

Текущий рабочий срез уже вышел за пункт 2 и частично закрывает `questions-service`:

- Postgres DB: `auth_db`, `questions_db`, `answers_db`, `ai_feedback_db`.
- Kafka topics: `answer.uploaded`, `feedback.created`.
- MinIO buckets: `speaking-content-assets`, `speaking-user-answers`.
- Gateway endpoints для тем, question sets и interview-аудио.
- `questions-service`, который читает `questions_db` и отдает аудио из MinIO.
- Отдельные `questions_schema.sql` и `questions_seed.sql` для локальной разработки.
- Seed audio init-контейнер для загрузки MP3 в MinIO.
- Readiness healthcheck для `questions-service`: Postgres + MinIO bucket.
- Gateway `/api/status`, который проверяет готовность внутреннего сервиса.

Следующий практический шаг: подключить frontend к gateway endpoints без прямого доступа к MinIO, Postgres или внутренним сервисам.

## Принцип

Двигаемся маленькими шагами: сначала инфраструктурный каркас, потом один минимальный сервис, затем связь между сервисами. Общие helpers и contracts добавляем только когда появляется реальная потребность, а не заранее.
