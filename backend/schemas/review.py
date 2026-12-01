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


class PolicyUploadResponse(BaseModel):
    policy_id: str
    filename: str
    chunks_indexed: int


class StartReviewRequest(BaseModel):
    pr_url: str
    policy_id: str


class ResumeReviewRequest(BaseModel):
    action: Literal["approve", "edit", "reject"]
    edited_draft: ReviewDraft | None = None


class ResumeReviewResponse(BaseModel):
    thread_id: str
    human_decision: Literal["approve", "edit", "reject"]
    published_result: str
    draft: ReviewDraft
