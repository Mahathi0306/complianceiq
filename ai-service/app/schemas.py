from typing import Any

from pydantic import BaseModel, Field


class ContextRequest(BaseModel):
    context: dict[str, Any]


class GeneratedResponse(BaseModel):
    text: str
    model: str


# The exact shape the language model must reply with
class Summary(BaseModel):
    overview: str = Field(min_length=10)
    findings: list[str] = Field(min_length=1)
    next_steps: list[str] = Field(min_length=1)


class Report(BaseModel):
    subject: str = Field(min_length=5)
    grounds_for_suspicion: list[str] = Field(min_length=1)
    transaction_overview: str = Field(min_length=10)
    recommendation: str = Field(min_length=5)
