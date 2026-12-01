import logging
import sqlite3
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from langgraph.checkpoint.sqlite import SqliteSaver

from backend.agent.graph import build_graph
from backend.api.routes import router
from backend.core import config
from backend.services.policy_rag_service import index_policy_pdf
from backend.services.review_store import init_review_table

logger = logging.getLogger(__name__)


def _seed_default_policy() -> None:
    default_index = config.INDEXES_DIR / "eng-v1.json"
    sample_pdf = config.PROJECT_ROOT / "samples" / "devguard_engineering_policy.pdf"
    if default_index.exists() or not sample_pdf.exists() or not config.GOOGLE_API_KEY:
        return
    try:
        chunks = index_policy_pdf("eng-v1", sample_pdf)
        logger.info("Auto-seeded default policy 'eng-v1' (%d chunks).", chunks)
    except Exception:
        logger.warning("Failed to auto-seed default policy 'eng-v1'.", exc_info=True)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None]:
    config.ensure_data_dirs()
    init_review_table()
    _seed_default_policy()
    conn = sqlite3.connect(str(config.SQLITE_DB_PATH), check_same_thread=False)
    try:
        app.state.graph = build_graph(checkpointer=SqliteSaver(conn))
        yield
    finally:
        conn.close()


app = FastAPI(title="DevGuard API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health_check() -> dict[str, str]:
    return {
        "status": "ok",
        "llm_model": config.GROQ_MODEL,
        "embedding_model": config.EMBEDDING_MODEL,
    }


app.include_router(router)

if __name__ == "__main__":
    uvicorn.run("backend.main:app", host="127.0.0.1", port=8000, reload=True)