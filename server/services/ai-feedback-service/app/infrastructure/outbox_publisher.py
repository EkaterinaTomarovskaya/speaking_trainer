import json
import logging
import threading
import time

from kafka import KafkaProducer

from app.infrastructure.feedback_repository import (
    fetch_unpublished_outbox_events,
    mark_outbox_event_failed,
    mark_outbox_event_published,
)
from app.settings import get_settings

logger = logging.getLogger(__name__)


class FeedbackOutboxPublisher:
    def __init__(self) -> None:
        self._stop_event = threading.Event()
        self._thread: threading.Thread | None = None

    def start(self) -> None:
        settings = get_settings()
        if not settings.outbox_publisher_enabled:
            logger.info("AI feedback outbox publisher is disabled")
            return

        if self._thread and self._thread.is_alive():
            return

        self._thread = threading.Thread(
            target=self._run,
            name="ai-feedback-outbox-publisher",
            daemon=True,
        )
        self._thread.start()

    def stop(self) -> None:
        self._stop_event.set()
        if self._thread:
            self._thread.join(timeout=5)

    def _run(self) -> None:
        settings = get_settings()
        producer: KafkaProducer | None = None

        while not self._stop_event.is_set():
            try:
                if producer is None:
                    producer = KafkaProducer(
                        bootstrap_servers=settings.kafka_bootstrap_servers,
                        key_serializer=lambda key: key.encode("utf-8"),
                        value_serializer=lambda value: json.dumps(value).encode("utf-8"),
                    )

                events = fetch_unpublished_outbox_events()
                for event in events:
                    try:
                        producer.send(
                            event["topic"],
                            key=event["message_key"],
                            value=event["payload"],
                        ).get(timeout=10)
                        mark_outbox_event_published(event["id"])
                    except Exception as exc:
                        mark_outbox_event_failed(event["id"], f"{exc.__class__.__name__}: {exc}")
                        logger.warning("Failed to publish feedback outbox event %s: %s", event["id"], exc)

                producer.flush(timeout=10)
            except Exception as exc:
                if producer is not None:
                    producer.close(timeout=5)
                    producer = None
                logger.warning("AI feedback outbox publisher loop failed: %s", exc)

            time.sleep(settings.outbox_poll_interval_seconds)

        if producer is not None:
            producer.close(timeout=5)
