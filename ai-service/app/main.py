import json
import logging
import re

from fastapi import FastAPI
from pydantic import BaseModel

from . import fallbacks, prompts
from .llm import Llm
from .schemas import ContextRequest, GeneratedResponse, Report, Summary

logger = logging.getLogger("ai-service")
app = FastAPI(title="ComplianceIQ AI Service")
llm = Llm()


def to_text(document: BaseModel) -> str:
    parts = []
    for key, value in document.model_dump().items():
        body = "\n".join(f"- {item}" for item in value) if isinstance(value, list) else value
        parts.append(f"{key.replace('_', ' ').capitalize()}\n{body}")
    return "\n\n".join(parts)


def generate(system, schema, fallback, context) -> GeneratedResponse:
    if llm.enabled:
        try:
            reply = llm.complete(system, json.dumps(context, default=str))
            match = re.search(r"\{.*\}", reply, re.DOTALL)
            # Schema validation: a reply with missing or wrong fields is rejected
            document = schema.model_validate_json(match.group(0) if match else reply)
            return GeneratedResponse(text=to_text(document), model=llm.model)
        except Exception:
            logger.exception("model output rejected, using template")
    return GeneratedResponse(text=to_text(schema(**fallback(context))), model="template")


@app.post("/summary", response_model=GeneratedResponse)
def summary(request: ContextRequest):
    return generate(prompts.SUMMARY_SYSTEM, Summary, fallbacks.summary, request.context)


@app.post("/report", response_model=GeneratedResponse)
def report(request: ContextRequest):
    return generate(prompts.REPORT_SYSTEM, Report, fallbacks.report, request.context)
