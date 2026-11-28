import operator
from typing import Annotated, TypedDict

from backend.schemas.review import Finding, ReviewDraft


class DevGuardState(TypedDict, total=False):
    pr_url: str
    policy_id: str
    diff_text: str
    findings: Annotated[list[Finding], operator.add]
    draft: ReviewDraft | None
    human_decision: str | None
    published_result: str | None
