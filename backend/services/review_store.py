import sqlite3
from collections.abc import Generator
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import UTC, datetime

from backend.core import config
from backend.schemas.review import ReviewDraft


@dataclass(frozen=True)
class ReviewRecord:
    thread_id: str
    pr_url: str
    policy_id: str
    verdict: str
    human_decision: str
    draft: ReviewDraft
    created_at: str


@contextmanager
def _get_connection() -> Generator[sqlite3.Connection]:
    config.ensure_data_dirs()
    conn = sqlite3.connect(str(config.SQLITE_DB_PATH))
    conn.row_factory = sqlite3.Row
    try:
        with conn:
            yield conn
    finally:
        conn.close()


def init_review_table() -> None:
    with _get_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS published_reviews (
                thread_id TEXT PRIMARY KEY,
                pr_url TEXT NOT NULL,
                policy_id TEXT NOT NULL,
                verdict TEXT NOT NULL,
                human_decision TEXT NOT NULL,
                draft_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )


def _row_to_record(row: sqlite3.Row) -> ReviewRecord:
    return ReviewRecord(
        thread_id=str(row["thread_id"]),
        pr_url=str(row["pr_url"]),
        policy_id=str(row["policy_id"]),
        verdict=str(row["verdict"]),
        human_decision=str(row["human_decision"]),
        draft=ReviewDraft.model_validate_json(str(row["draft_json"])),
        created_at=str(row["created_at"]),
    )


def save_review(
    thread_id: str,
    pr_url: str,
    policy_id: str,
    human_decision: str,
    draft: ReviewDraft,
) -> ReviewRecord:
    init_review_table()
    created_at = datetime.now(UTC).isoformat()
    with _get_connection() as conn:
        conn.execute(
            """
            INSERT OR REPLACE INTO published_reviews
                (thread_id, pr_url, policy_id, verdict, human_decision, draft_json, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                thread_id,
                pr_url,
                policy_id,
                draft.verdict,
                human_decision,
                draft.model_dump_json(),
                created_at,
            ),
        )
    return ReviewRecord(
        thread_id=thread_id,
        pr_url=pr_url,
        policy_id=policy_id,
        verdict=draft.verdict,
        human_decision=human_decision,
        draft=draft,
        created_at=created_at,
    )


def list_reviews() -> list[ReviewRecord]:
    init_review_table()
    with _get_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM published_reviews ORDER BY created_at DESC"
        ).fetchall()
    records: list[ReviewRecord] = []
    for row in rows:
        records.append(_row_to_record(row))
    return records


def get_review(thread_id: str) -> ReviewRecord | None:
    init_review_table()
    with _get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM published_reviews WHERE thread_id = ?",
            (thread_id,),
        ).fetchone()
    if row is None:
        return None
    return _row_to_record(row)


