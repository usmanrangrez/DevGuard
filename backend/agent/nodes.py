from typing import Any

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_core.runnables import RunnableConfig
from langchain_groq import ChatGroq
from langgraph.config import get_stream_writer
from langgraph.types import interrupt
from pydantic import BaseModel, Field

from backend.agent.state import DevGuardState
from backend.core import config
from backend.schemas.review import Finding, ReviewDraft
from backend.services.github_service import fetch_pr_diff
from backend.services.policy_rag_service import search_policy
from backend.services.review_store import save_review


class AuditResult(BaseModel):
    findings: list[Finding] = Field(default_factory=list)


def _emit_progress(event: dict[str, Any]) -> None:
    try:
        writer = get_stream_writer()
    except RuntimeError:
        return
    writer(event)


def _get_llm() -> ChatGroq:
    if not config.GROQ_API_KEY:
        raise RuntimeError("GROQ_API_KEY is missing in .env.")
    return ChatGroq(
        model=config.GROQ_MODEL,
        temperature=0,
        reasoning_effort="low",
    )


def fetch_pr_diff_node(state: DevGuardState) -> dict[str, Any]:
    pr_url = state["pr_url"]
    _emit_progress({"node": "fetch_pr_diff", "status": "started"})
    diff_text = fetch_pr_diff(pr_url)
    _emit_progress({"node": "fetch_pr_diff", "status": "done", "chars": len(diff_text)})
    return {"diff_text": diff_text}


def security_audit_node(state: DevGuardState) -> dict[str, Any]:
    diff_text = state.get("diff_text", "")
    _emit_progress({"node": "security_audit", "status": "started"})

    if not diff_text.strip():
        return {"findings": []}

    system_instruction = (
        "You are a senior software engineer reviewing a GitHub PR diff. "
        "Identify real security vulnerabilities (hardcoded secrets, SQL injection, XSS, "
        "insecure auth, command injection and more). Set source='security' and policy_citation=None "
        "on every finding. Return an empty findings list if the diff is safe."
    )
    human_instruction = (
        f"Review this PR diff for security vulnerabilities:\n\n{diff_text}"
    )

    structured_llm = _get_llm().with_structured_output(AuditResult, method="json_schema")

    raw = structured_llm.invoke(
        [
            SystemMessage(content=system_instruction),
            HumanMessage(content=human_instruction),
        ]
    )

    result = AuditResult.model_validate(raw)

    _emit_progress(
        {"node": "security_audit", "status": "done", "count": len(result.findings)}
    )
    return {"findings": result.findings}


def policy_rag_audit_node(state: DevGuardState) -> dict[str, Any]:
    diff_text = state.get("diff_text", "")
    policy_id = state.get("policy_id", "")

    _emit_progress({"node": "policy_rag_audit", "status": "started"})

    if not diff_text.strip() or not policy_id.strip():
        return {"findings": []}

    hits = search_policy(policy_id, diff_text, k=4)

    policy_blocks: list[str] = []

    for hit in hits:
        policy_blocks.append(f"[{hit.citation}]\n{hit.text}")

    policy_context = "\n\n".join(policy_blocks)

    system_instruction = (
        "You are a strict engineering compliance reviewer. Compare the PR diff ONLY against "
        "the provided company policy excerpts. For every violation, set source='policy_rag' "
        "and copy the exact bracketed citation (e.g. 'eng_policy.pdf · Page 2') into policy_citation. "
        "Return an empty findings list if no policy rule is violated."
    )
    human_instruction = (
        f"Company Policy Excerpts:\n{policy_context}\n\nPR Diff:\n{diff_text}"
    )

    structured_llm = _get_llm().with_structured_output(AuditResult, method="json_schema")
    
    raw = structured_llm.invoke(
        [
            SystemMessage(content=system_instruction),
            HumanMessage(content=human_instruction),
        ]
    )

    result = AuditResult.model_validate(raw)

    _emit_progress(
        {"node": "policy_rag_audit", "status": "done", "count": len(result.findings)}
    )

    return {"findings": result.findings}


def synthesize_review_node(state: DevGuardState) -> dict[str, Any]:
    findings = state.get("findings", [])
    _emit_progress(
        {
            "node": "synthesize_review",
            "status": "started",
            "input_findings": len(findings),
        }
    )

    if not findings:
        clean_draft = ReviewDraft(
            verdict="APPROVE",
            summary="No security vulnerabilities or engineering policy violations were detected.",
            findings=[],
        )
        _emit_progress(
            {
                "node": "synthesize_review",
                "status": "done",
                "verdict": clean_draft.verdict,
            }
        )
        return {"draft": clean_draft}

    findings_lines: list[str] = []

    for idx, item in enumerate(findings, start=1):
        findings_lines.append(f"{idx}. {item.model_dump_json()}")
    findings_blob = "\n".join(findings_lines)

    system_instruction = (
        "You are a principal engineer writing a final GitHub PR review draft. "
        "Combine the findings below into one clean ReviewDraft: deduplicate overlapping issues "
        "while preserving exact policy_citation strings, write a concise 2-3 sentence summary, "
        "and set verdict='REQUEST_CHANGES' if any HIGH severity issue exists, 'COMMENT' if only "
        "MEDIUM/LOW issues exist, or 'APPROVE' if no issues exist."
    )
    human_instruction = f"Audit findings to synthesize:\n{findings_blob}"

    structured_llm = _get_llm().with_structured_output(ReviewDraft, method="json_schema")

    raw = structured_llm.invoke(
        [
            SystemMessage(content=system_instruction),
            HumanMessage(content=human_instruction),
        ]
    )

    draft = ReviewDraft.model_validate(raw)
    _emit_progress(
        {"node": "synthesize_review", "status": "done", "verdict": draft.verdict}
    )

    return {"draft": draft}


def publish_review_node(
    state: DevGuardState, config: RunnableConfig
) -> dict[str, Any]:
    draft = state.get("draft")

    if draft is None:
        raise RuntimeError("Cannot publish review: draft is missing from state.")

    pr_url = state.get("pr_url", "")
    policy_id = state.get("policy_id", "")

    configurable = config.get("configurable", {})
    thread_id = str(configurable.get("thread_id", "default"))

    _emit_progress({"node": "publish_review", "status": "awaiting_human"})


    decision_payload = interrupt({"pr_url": pr_url, "draft": draft.model_dump()})

    if not isinstance(decision_payload, dict):
        raise TypeError("Resume payload must be a dict with an 'action' key.")

    action = str(decision_payload.get("action", "")).strip().lower()

    if action == "approve":
        final_draft = draft
        record = save_review(thread_id, pr_url, policy_id, "approve", final_draft)
        result_msg = f"saved_to_sqlite:{record.thread_id}"
    elif action == "edit":
        edited_raw = decision_payload.get("edited_draft")
        if edited_raw is None:
            raise ValueError("Action 'edit' requires 'edited_draft'.")
        final_draft = ReviewDraft.model_validate(edited_raw)
        record = save_review(thread_id, pr_url, policy_id, "edit", final_draft)
        result_msg = f"saved_edited_to_sqlite:{record.thread_id}"
    elif action == "reject":
        final_draft = draft
        save_review(thread_id, pr_url, policy_id, "reject", final_draft)
        result_msg = f"rejected:{thread_id}"
    else:
        raise ValueError(
            f"Unsupported human action: {action!r}. Expected approve, edit, or reject."
        )

    _emit_progress({"node": "publish_review", "status": "done", "decision": action})
    return {
        "draft": final_draft,
        "human_decision": action,
        "published_result": result_msg,
    }
