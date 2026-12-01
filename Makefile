.PHONY: dev debug lint typecheck

dev:
	uv run python -m backend.main

debug:
	uv run --with debugpy python -m debugpy --listen 127.0.0.1:5678 --wait-for-client -m uvicorn backend.main:app --host 127.0.0.1 --port 8000

lint:
	uv run ruff check backend scripts

typecheck:
	uv run basedpyright backend
