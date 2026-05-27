import json
import logging
import threading
import time

from kafka import KafkaConsumer

from app.infrastructure.feedback_repository import create_stub_feedback_for_answer
from app.settings import get_settings

logger = logging.getLogger(__name__)


class AnswerUploadedConsumer:
    def __init__(self) -> None:
        self._stop_event = threading.Event()
        self._thread: threading.Thread | None = None

    def start(self) -> None:
        settings = get_settings()
        if not settings.consumer_enabled:
            logger.info("AI feedback Kafka consumer is disabled")
            return

        if self._thread and self._thread.is_alive():
            return

        self._thread = threading.Thread(
            target=self._run,
            name="ai-feedback-answer-uploaded-consumer",
            daemon=True,
        )
        self._thread.start()

    def stop(self) -> None:
        self._stop_event.set()
        if self._thread:
            self._thread.join(timeout=5)

    def _run(self) -> None:
        settings = get_settings()
        consumer: KafkaConsumer | None = None

        while not self._stop_event.is_set():
            try:
                if consumer is None:
                    consumer = KafkaConsumer(
                        settings.kafka_answer_uploaded_topic,
                        bootstrap_servers=settings.kafka_bootstrap_servers,
                        group_id=settings.kafka_consumer_group,
                        enable_auto_commit=False,
                        auto_offset_reset="earliest",
                        key_deserializer=lambda key: key.decode("utf-8") if key else None,
                        value_deserializer=lambda value: json.loads(value.decode("utf-8")),
                    )

                records = consumer.poll(timeout_ms=1000, max_records=10)
                for batch in records.values():
                    for message in batch:
                        create_stub_feedback_for_answer(message.value)
                        consumer.commit()
            except Exception as exc:
                if consumer is not None:
                    consumer.close(timeout=5)
                    consumer = None
                logger.warning("AI feedback Kafka consumer failed: %s", exc)
                time.sleep(2)

        if consumer is not None:
            consumer.close(timeout=5)
