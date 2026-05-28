import json
import logging
import threading
import time
from uuid import UUID

from kafka import KafkaConsumer

from app.infrastructure.answers_client import (
    get_answer,
    save_transcription,
    save_transcription_error,
)
from app.infrastructure.storage import download_answer_audio
from app.infrastructure.transcriber import transcribe_audio
from app.settings import get_settings

logger = logging.getLogger(__name__)


class AnswerUploadedConsumer:
    def __init__(self) -> None:
        self._stop_event = threading.Event()
        self._thread: threading.Thread | None = None

    def start(self) -> None:
        settings = get_settings()
        if not settings.consumer_enabled:
            logger.info("Transcription Kafka consumer is disabled")
            return

        if self._thread and self._thread.is_alive():
            return

        self._thread = threading.Thread(
            target=self._run,
            name="transcription-answer-uploaded-consumer",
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

                records = consumer.poll(timeout_ms=1000, max_records=5)
                for batch in records.values():
                    for message in batch:
                        self._handle_message(message.value)
                        consumer.commit()
            except Exception as exc:
                if consumer is not None:
                    consumer.close(timeout=5)
                    consumer = None
                logger.warning("Transcription Kafka consumer failed: %s", exc)
                time.sleep(2)

        if consumer is not None:
            consumer.close(timeout=5)

    def _handle_message(self, event: dict) -> None:
        answer_id = UUID(event["answer_id"])
        try:
            answer = get_answer(answer_id)
            if answer is None:
                logger.warning("Answer %s was not found, skipping transcription", answer_id)
                return

            existing_transcription = (answer.get("transcription") or "").strip()
            if existing_transcription:
                if answer.get("transcription_status") != "completed":
                    save_transcription(answer_id, existing_transcription)
                return

            audio = download_answer_audio(answer["audio_object_key"])
            transcription = transcribe_audio(
                content=audio,
                filename=f"{answer_id}.webm",
                content_type=answer["audio_content_type"],
            )
            save_transcription(answer_id, transcription)
        except Exception as exc:
            logger.warning("Failed to transcribe answer %s: %s", answer_id, exc)
            try:
                save_transcription_error(answer_id, f"{exc.__class__.__name__}: {exc}")
            except Exception as save_exc:
                logger.warning(
                    "Failed to save transcription error for answer %s: %s",
                    answer_id,
                    save_exc,
                )
