import json
import logging
from collections.abc import Generator
from pathlib import Path
from typing import Annotated, Any
from uuid import uuid4

from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile, status
from fastapi.responses import StreamingResponse
from langgraph.types import Command

from backend.core import config
from backend.schemas.review import (
    PolicyUploadResponse,
    ResumeReviewRequest,
    ResumeReviewResponse,
    StartReviewRequest,
)
from backend.services.github_service import parse_pr_url
from backend.services.policy_rag_service import (
    PolicyRagError,
    index_policy_pdf,
    validate_policy_id,
)
from backend.services.review_store import ReviewRecord, get_review, list_reviews

logger = logging.getLogger(__name__)
MAX_PDF_BYTES = 10 * 1024 * 1024  # 10 MB

router = APIRouter(prefix="/api", tags=["devguard"])


@router.post("/policies/upload", status_code=status.HTTP_201_CREATED)
def upload_policy(
    policy_id: Annotated[str, Form()],
    file: Annotated[UploadFile, File()],
) -> PolicyUploadResponse:
    try:
        safe_id = validate_policy_id(policy_id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    safe_filename = Path(file.filename or "").name
    if not safe_filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only .pdf files are supported.",
        )

    content = file.file.read(MAX_PDF_BYTES + 1)
    if len(content) > MAX_PDF_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="PDF exceeds 10 MB limit.",
        )

    config.ensure_data_dirs()
    saved_path = config.POLICIES_DIR / f"{safe_id}_{safe_filename}"
    saved_path.write_bytes(content)

    try:
        chunks_count = index_policy_pdf(safe_id, saved_path)
    except PolicyRagError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    return PolicyUploadResponse(
        policy_id=safe_id,
        filename=safe_filename,
        chunks_indexed=chunks_count,
    )


@router.get("/reviews")
def list_published_reviews() -> list[ReviewRecord]:
    return list_reviews()


@router.get("/reviews/{thread_id}")
def get_published_review(thread_id: str) -> ReviewRecord:
    record = get_review(thread_id)
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Review not found: {thread_id}",
        )
    return record


def _sse_line(event: dict[str, Any]) -> str:
    return f"data: {json.dumps(event)}\n\n"


@router.post("/reviews/start")
def start_review(payload: StartReviewRequest, request: Request) -> StreamingResponse:
    try:
        parse_pr_url(payload.pr_url)
        safe_policy_id = validate_policy_id(payload.policy_id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    if not (config.INDEXES_DIR / f"{safe_policy_id}.json").exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Policy index not found: {safe_policy_id}",
        )

    graph = request.app.state.graph
    thread_id = f"rev-{uuid4().hex[:10]}"
    thread_cfg = {"configurable": {"thread_id": thread_id}}

    def event_stream() -> Generator[str]:
        yield _sse_line({"type": "started", "thread_id": thread_id})
        try:
            for mode, chunk in graph.stream(
                {"pr_url": payload.pr_url, "policy_id": safe_policy_id},
                config=thread_cfg,
                stream_mode=["messages", "custom"],
            ):
                if mode == "custom" and isinstance(chunk, dict):
                    yield _sse_line({"type": "progress", "data": chunk})
                elif mode == "messages":
                    msg_chunk, metadata = chunk
                    if (
                        isinstance(metadata, dict)
                        and metadata.get("langgraph_node") == "synthesize_review"
                        and getattr(msg_chunk, "content", "")
                    ):
                        yield _sse_line({"type": "token", "content": str(msg_chunk.content)})

            snapshot = graph.get_state(thread_cfg)
            draft = snapshot.values.get("draft")
            yield _sse_line(
                {
                    "type": "awaiting_human",
                    "thread_id": thread_id,
                    "draft": draft.model_dump() if draft is not None else None,
                }
            )
        except Exception as exc:
            logger.exception("SSE review stream failed for %s", thread_id)
            yield _sse_line({"type": "error", "detail": str(exc)})

    return StreamingResponse(event_stream(), media_type="text/event-stream")


@router.post("/reviews/{thread_id}/resume")
def resume_review(
    thread_id: str,
    payload: ResumeReviewRequest,
    request: Request,
) -> ResumeReviewResponse:
    if payload.action == "edit" and payload.edited_draft is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="edited_draft is required when action is 'edit'.",
        )

    graph = request.app.state.graph
    thread_cfg = {"configurable": {"thread_id": thread_id}}
    snapshot = graph.get_state(thread_cfg)

    if not snapshot.values:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Review thread not found: {thread_id}",
        )
    if not snapshot.next:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Review thread already completed: {thread_id}",
        )

    resume_data: dict[str, Any] = {"action": payload.action}
    if payload.edited_draft is not None:
        resume_data["edited_draft"] = payload.edited_draft.model_dump()

    final_state = graph.invoke(Command(resume=resume_data), config=thread_cfg)
    return ResumeReviewResponse(
        thread_id=thread_id,
        human_decision=payload.action,
        published_result=str(final_state["published_result"]),
        draft=final_state["draft"],
    )