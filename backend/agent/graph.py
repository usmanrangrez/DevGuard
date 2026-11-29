from collections.abc import Generator
from contextlib import contextmanager
from typing import Any

from langgraph.checkpoint.sqlite import SqliteSaver
from langgraph.graph import END, START, StateGraph

from backend.agent.nodes import (
    fetch_pr_diff_node,
    policy_rag_audit_node,
    publish_review_node,
    security_audit_node,
    synthesize_review_node,
)
from backend.agent.state import DevGuardState
from backend.core import config


def build_graph(checkpointer: Any = None) -> Any:
    builder = StateGraph(DevGuardState)

    builder.add_node("fetch_pr_diff", fetch_pr_diff_node)
    builder.add_node("security_audit", security_audit_node)
    builder.add_node("policy_rag_audit", policy_rag_audit_node)
    builder.add_node("synthesize_review", synthesize_review_node)
    builder.add_node("publish_review", publish_review_node)

    builder.add_edge(START, "fetch_pr_diff")
    builder.add_edge("fetch_pr_diff", "security_audit")
    builder.add_edge("fetch_pr_diff", "policy_rag_audit")
    builder.add_edge(["security_audit", "policy_rag_audit"], "synthesize_review")
    builder.add_edge("synthesize_review", "publish_review")
    builder.add_edge("publish_review", END)

    return builder.compile(checkpointer=checkpointer)


@contextmanager
def open_devguard_graph() -> Generator[Any]:
    config.ensure_data_dirs()
    with SqliteSaver.from_conn_string(str(config.SQLITE_DB_PATH)) as checkpointer:
        yield build_graph(checkpointer=checkpointer)