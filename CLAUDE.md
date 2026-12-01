# DevGuard

Stateful AI GitHub PR security and engineering-policy review workbench.

- `backend/` — FastAPI + LangGraph (Python 3.14, `uv`). Run: `uv run python -m backend.main` (http://127.0.0.1:8000).
- `frontend/` — Vite + React 19 + TypeScript + Tailwind v4 + shadcn (radix-mira). Run: `cd frontend && npm run dev` (http://localhost:5173).

## Rules for agents

- For any frontend work, use the **ui-ux-pro-max** skill for UX rules and follow
  **`frontend/DESIGN.md`** for the visual system. DESIGN.md wins on conflicts.
- Impeccable is installed for this project; its design hook checks UI edits.
- Frontend types in `frontend/src/api/types.ts` mirror `backend/schemas/review.py`
  and `backend/services/review_store.py`. Change both in the same commit.
- Never read, print or commit `.env` or anything in `data/`.
- Ask before committing or pushing.
- The user is relearning React: explain new APIs briefly when asked.
