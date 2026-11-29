from typing import Literal

from pydantic import BaseModel, Field


# represents  one single issue spotted in a Pull Request.
class Finding(BaseModel):
    source: Literal["security", "policy_rag"]
    severity: Literal["HIGH", "MEDIUM", "LOW"]
    file_path: str
    line_hint: str
    title: str
    explanation: str
    suggested_fix: str
    policy_citation: str | None = None


# represents the full draft review shown at the HITL approval gate.
class ReviewDraft(BaseModel):
    verdict: Literal["APPROVE", "REQUEST_CHANGES", "COMMENT"]
    summary: str
    findings: list[Finding] = Field(default_factory=list)
