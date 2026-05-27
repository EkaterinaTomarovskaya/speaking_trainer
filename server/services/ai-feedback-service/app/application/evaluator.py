import json
import re
import urllib.error
import urllib.request
from dataclasses import dataclass

from app.domain.criteria import (
    CRITERIA_PROMPT_RU,
    COMMUNICATION_TITLE,
    LANGUAGE_TITLE,
    MAX_COMMUNICATION_SCORE,
    MAX_LANGUAGE_SCORE,
    MAX_ORGANIZATION_SCORE,
    MAX_TOTAL_SCORE,
    ORGANIZATION_TITLE,
    get_default_criteria,
)
from app.settings import get_settings


@dataclass(frozen=True)
class EvaluationResult:
    payload: dict
    mode: str


FEEDBACK_JSON_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "required": [
        "answer_id",
        "question_id",
        "question_number",
        "question_text",
        "transcription",
        "total_score",
        "max_score",
        "criteria",
        "recommendations",
    ],
    "properties": {
        "answer_id": {"type": "string"},
        "question_id": {"type": ["string", "null"]},
        "question_number": {"type": ["integer", "null"]},
        "question_text": {"type": "string"},
        "transcription": {"type": "string"},
        "total_score": {"type": "integer", "minimum": 0, "maximum": MAX_TOTAL_SCORE},
        "max_score": {"type": "integer", "enum": [MAX_TOTAL_SCORE]},
        "criteria": {
            "type": "object",
            "additionalProperties": False,
            "required": ["communication", "organization", "language"],
            "properties": {
                "communication": {
                    "type": "object",
                    "additionalProperties": False,
                    "required": ["title", "score", "max_score", "comment"],
                    "properties": {
                        "title": {"type": "string", "enum": [COMMUNICATION_TITLE]},
                        "score": {"type": "integer", "minimum": 0, "maximum": MAX_COMMUNICATION_SCORE},
                        "max_score": {"type": "integer", "enum": [MAX_COMMUNICATION_SCORE]},
                        "comment": {"type": "string"},
                    },
                },
                "organization": {
                    "type": "object",
                    "additionalProperties": False,
                    "required": ["title", "score", "max_score", "comment"],
                    "properties": {
                        "title": {"type": "string", "enum": [ORGANIZATION_TITLE]},
                        "score": {"type": "integer", "minimum": 0, "maximum": MAX_ORGANIZATION_SCORE},
                        "max_score": {"type": "integer", "enum": [MAX_ORGANIZATION_SCORE]},
                        "comment": {"type": "string"},
                    },
                },
                "language": {
                    "type": "object",
                    "additionalProperties": False,
                    "required": ["title", "score", "max_score", "comment"],
                    "properties": {
                        "title": {"type": "string", "enum": [LANGUAGE_TITLE]},
                        "score": {"type": "integer", "minimum": 0, "maximum": MAX_LANGUAGE_SCORE},
                        "max_score": {"type": "integer", "enum": [MAX_LANGUAGE_SCORE]},
                        "comment": {"type": "string"},
                    },
                },
            },
        },
        "recommendations": {
            "type": "array",
            "items": {"type": "string"},
        },
    },
}


def evaluate_answer(answer: dict, question: dict) -> EvaluationResult:
    settings = get_settings()
    if settings.openai_api_key:
        try:
            return EvaluationResult(
                payload=_evaluate_with_openai(answer, question),
                mode="openai",
            )
        except Exception:
            return EvaluationResult(
                payload=_evaluate_locally(answer, question),
                mode="local-rubric-fallback",
            )

    return EvaluationResult(
        payload=_evaluate_locally(answer, question),
        mode="local-rubric-fallback",
    )


def _evaluate_with_openai(answer: dict, question: dict) -> dict:
    settings = get_settings()
    request_payload = {
        "model": settings.openai_model,
        "input": [
            {
                "role": "system",
                "content": CRITERIA_PROMPT_RU,
            },
            {
                "role": "user",
                "content": json.dumps(
                    _build_evaluation_input(answer, question),
                    ensure_ascii=False,
                ),
            },
        ],
        "text": {
            "format": {
                "type": "json_schema",
                "name": "ege_interview_feedback",
                "strict": True,
                "schema": FEEDBACK_JSON_SCHEMA,
            },
        },
    }
    request = urllib.request.Request(
        "https://api.openai.com/v1/responses",
        data=json.dumps(request_payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {settings.openai_api_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(
            request,
            timeout=settings.openai_timeout_seconds,
        ) as response:
            response_payload = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        error_body = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"OpenAI request failed: {exc.code} {error_body}") from exc

    output_text = _extract_output_text(response_payload)
    return _normalize_feedback_payload(
        json.loads(output_text),
        answer=answer,
        question=question,
    )


def _evaluate_locally(answer: dict, question: dict) -> dict:
    transcription = (answer.get("transcription") or "").strip()
    word_count = len(re.findall(r"[A-Za-zА-Яа-яЁё']+", transcription))

    if word_count == 0:
        communication_score = 0
        organization_score = 0
        language_score = 0
        recommendations = [
            "Добавьте развернутый ответ на вопрос.",
            "Запишите ответ фразами, а не отдельными словами.",
        ]
    elif word_count < 8:
        communication_score = 1
        organization_score = 0
        language_score = 1
        recommendations = [
            "Ответ слишком короткий: добавьте причину или пример.",
            "Старайтесь отвечать полным предложением.",
        ]
    elif word_count < 20:
        communication_score = 2
        organization_score = 1
        language_score = 3
        recommendations = [
            "Добавьте больше конкретики и объяснение своей позиции.",
            "Используйте связки: because, also, for example.",
        ]
    elif word_count < 40:
        communication_score = 3
        organization_score = 1
        language_score = 4
        recommendations = [
            "Ответ уже раскрыт, но его можно усилить конкретным примером.",
            "Проверьте устойчивые выражения и предлоги.",
        ]
    else:
        communication_score = 4
        organization_score = 1
        language_score = 4
        recommendations = [
            "Сохраняйте структуру: короткая позиция, причина, пример.",
            "Следите за точностью грамматики и устойчивых выражений.",
        ]

    payload = {
        **_build_public_context(answer, question),
        "total_score": communication_score + organization_score + language_score,
        "max_score": MAX_TOTAL_SCORE,
        "criteria": get_default_criteria(),
        "recommendations": recommendations,
    }
    payload["criteria"]["communication"]["score"] = communication_score
    payload["criteria"]["communication"]["comment"] = _communication_comment(word_count)
    payload["criteria"]["organization"]["score"] = organization_score
    payload["criteria"]["organization"]["comment"] = _organization_comment(organization_score)
    payload["criteria"]["language"]["score"] = language_score
    payload["criteria"]["language"]["comment"] = _language_comment(language_score)
    return _normalize_feedback_payload(payload, answer=answer, question=question)


def _build_evaluation_input(answer: dict, question: dict) -> dict:
    return {
        "answer_id": str(answer["id"]),
        "question_id": answer.get("question_id"),
        "question_number": question.get("question_number"),
        "question_text": question.get("text") or "",
        "transcription": answer.get("transcription") or "",
    }


def _build_public_context(answer: dict, question: dict) -> dict:
    return {
        "answer_id": str(answer["id"]),
        "question_id": answer.get("question_id"),
        "question_number": question.get("question_number"),
        "question_text": question.get("text") or "",
        "transcription": answer.get("transcription") or "",
    }


def _normalize_feedback_payload(payload: dict, *, answer: dict, question: dict) -> dict:
    public_context = _build_public_context(answer, question)
    normalized = {
        **public_context,
        "total_score": int(payload.get("total_score", 0)),
        "max_score": MAX_TOTAL_SCORE,
        "criteria": get_default_criteria(),
        "recommendations": list(payload.get("recommendations") or []),
    }

    source_criteria = payload.get("criteria") or {}
    _copy_criterion(
        normalized,
        source_criteria,
        "communication",
        COMMUNICATION_TITLE,
        MAX_COMMUNICATION_SCORE,
    )
    _copy_criterion(
        normalized,
        source_criteria,
        "organization",
        ORGANIZATION_TITLE,
        MAX_ORGANIZATION_SCORE,
    )
    _copy_criterion(
        normalized,
        source_criteria,
        "language",
        LANGUAGE_TITLE,
        MAX_LANGUAGE_SCORE,
    )
    normalized["total_score"] = sum(
        normalized["criteria"][name]["score"]
        for name in ("communication", "organization", "language")
    )
    return normalized


def _copy_criterion(
    normalized: dict,
    source_criteria: dict,
    name: str,
    title: str,
    max_score: int,
) -> None:
    source = source_criteria.get(name) or {}
    score = int(source.get("score", 0))
    normalized["criteria"][name] = {
        "title": title,
        "score": min(max(score, 0), max_score),
        "max_score": max_score,
        "comment": str(source.get("comment") or ""),
    }


def _extract_output_text(response_payload: dict) -> str:
    if response_payload.get("output_text"):
        return response_payload["output_text"]

    chunks = []
    for item in response_payload.get("output", []):
        for content in item.get("content", []):
            if content.get("type") in {"output_text", "text"} and content.get("text"):
                chunks.append(content["text"])
    if chunks:
        return "".join(chunks)

    raise RuntimeError("OpenAI response does not contain output text")


def _communication_comment(word_count: int) -> str:
    if word_count == 0:
        return "Ответ отсутствует, коммуникативная задача не решена."
    if word_count < 8:
        return "Ответ слишком короткий и почти не раскрывает вопрос."
    if word_count < 20:
        return "Ответ частично раскрывает вопрос, но ему не хватает развития."
    if word_count < 40:
        return "Ответ по теме и в целом раскрыт, но можно добавить больше конкретики."
    return "Ответ развернутый и связан с поставленным вопросом."


def _organization_comment(score: int) -> str:
    if score == 0:
        return "Ответу не хватает связности и законченной фразы."
    return "Ответ логично воспринимается как реакция в формате интервью."


def _language_comment(score: int) -> str:
    if score == 0:
        return "Языковое оформление оценить невозможно из-за отсутствия фразовой речи."
    if score <= 2:
        return "Есть риск частых языковых ошибок или сильно ограниченного словаря."
    if score == 3:
        return "Язык в целом понятен, но нужны более точные грамматические конструкции."
    return "Язык в целом понятен; точечные ошибки лучше проверять по полной записи."
