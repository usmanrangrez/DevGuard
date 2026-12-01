from pathlib import Path

from fpdf import FPDF

PROJECT_ROOT = Path(__file__).resolve().parents[1]
OUTPUT_PDF = PROJECT_ROOT / "samples" / "devguard_engineering_policy.pdf"

POLICY_PAGES: list[tuple[str, list[str]]] = [
    (
        "Page 1 - Secrets, Credentials & Environment Standards (SEC-100)",
        [
            (
                "Rule SEC-101 (Zero Hardcoded Secrets): Engineers must never commit API keys, "
                "Stripe keys, Groq keys, database passwords, JWT signing secrets, or bearer tokens "
                "directly in Python, JavaScript, YAML, or Dockerfile source files. Even test or "
                "staging keys with prefixes such as sk-live-, sk-test-, ghp_, or AIza are strictly "
                "prohibited in Git commits."
            ),
            (
                "Rule SEC-102 (Centralized Environment Loading): All runtime credentials must be "
                "read exclusively from environment variables inside a single configuration module "
                "(backend/core/config.py) rather than calling os.getenv() ad-hoc across route or "
                "business-logic modules. Missing required secrets must fail fast with a clear "
                "domain error before external network calls begin."
            ),
            (
                "Rule SEC-103 (Repository Hygiene): Every repository must ignore .env, local key "
                "files, and runtime data directories in .gitignore prior to the initial commit. "
                "Pull requests that introduce credential literals must receive a HIGH severity "
                "finding and verdict REQUEST_CHANGES."
            ),
        ],
    ),
    (
        "Page 2 - Database & SQL Parameterization Standards (DB-200)",
        [
            (
                "Rule DB-201 (Mandatory Bound Parameters): Every SQL statement executed through "
                "sqlite3, psycopg, or SQLAlchemy must pass user-supplied or variable values via "
                "driver-bound parameter tuples (for example '?' or '%s' placeholders). Building "
                "SQL strings with Python f-strings, .format(), or '+' concatenation is a HIGH "
                "severity SQL injection violation requiring REQUEST_CHANGES."
            ),
            (
                "Rule DB-202 (Deterministic Connection Cleanup): Database connections must always "
                "be managed via a context manager that commits on success, rolls back on error, "
                "and explicitly closes the underlying connection handle in a finally block to "
                "prevent file-descriptor leaks and SQLite 'database is locked' contention."
            ),
            (
                "Rule DB-203 (UTC Timestamps Only): All persisted audit timestamps (created_at, "
                "updated_at) must be generated in UTC ISO-8601 format using datetime.now(UTC). "
                "Naive local timestamps without timezone offsets are forbidden in storage tables."
            ),
        ],
    ),
    (
        "Page 3 - Outbound HTTP Resilience & SSRF Prevention (NET-300)",
        [
            (
                "Rule NET-301 (Explicit HTTP Timeouts): Every outbound HTTP call made with httpx "
                "or similar clients must specify an explicit timeout configuration. Calling "
                "httpx.get() or httpx.post() without a timeout parameter is a HIGH reliability "
                "violation because a stalled upstream API can hang worker threads indefinitely."
            ),
            (
                "Rule NET-302 (Strict URL Parsing & Host Allowlisting): User-provided URLs must "
                "be parsed with urllib.parse.urlparse rather than regular expressions or substring "
                "checks. Services must enforce scheme == 'https' and verify parsed.hostname against "
                "an explicit allowlist (such as github.com) to prevent Server-Side Request Forgery "
                "(SSRF) via credential-prefix tricks like https://github.com@evil.example."
            ),
            (
                "Rule NET-303 (Upstream Status Mapping): External HTTP clients must translate "
                "404, 403 rate-limit, and network timeout failures into typed domain exceptions "
                "instead of leaking raw third-party traceback objects to API callers."
            ),
        ],
    ),
    (
        "Page 4 - API Validation, File Uploads & HTTP Semantics (API-400)",
        [
            (
                "Rule API-401 (Strict Request & Response Schemas): Every FastAPI mutation endpoint "
                "must validate request payloads and responses through Pydantic v2 BaseModel schemas "
                "using Literal constraints for finite enums. Accepting unvalidated dict[str, Any] "
                "request bodies on public endpoints is a MEDIUM violation."
            ),
            (
                "Rule API-402 (Bounded Uploads & Path Traversal Defense): File upload endpoints "
                "must enforce a hard byte ceiling (10 MB maximum) before buffering into memory or "
                "disk, returning HTTP 413 when exceeded. User-supplied identifiers or filenames "
                "must be sanitized with pathlib.Path.name and strict alphanumeric validation to "
                "block '../' path traversal attacks."
            ),
            (
                "Rule API-403 (REST Status Discipline): Resource creation routes must return HTTP "
                "201 Created, missing resources must raise HTTP 404, invalid client inputs must "
                "raise HTTP 400/422, and duplicate state transitions (such as resuming an already "
                "completed workflow) must raise HTTP 409 Conflict."
            ),
        ],
    ),
    (
        "Page 5 - Structured Logging, PII Redaction & Error Handling (LOG-500)",
        [
            (
                "Rule LOG-501 (No Bare Print or Blind Except): Production backend modules under "
                "backend/ must use Python's logging module rather than print() statements. Broad "
                "exception handlers at streaming or worker boundaries must call logger.exception() "
                "so full stack traces are preserved in server logs instead of silently swallowed."
            ),
            (
                "Rule LOG-502 (Secret & PII Redaction in Logs): Log statements and error responses "
                "must never echo raw API keys, Authorization headers, session cookies, or full "
                "customer personal data. Only safe identifiers (such as thread_id or policy_id) "
                "may appear in operational logs."
            ),
            (
                "Rule LOG-503 (Pre-Stream Validation): Streaming SSE endpoints must validate URL "
                "syntax and required resource existence before returning StreamingResponse, so "
                "client errors receive proper 400/404 status codes prior to HTTP 200 stream start."
            ),
        ],
    ),
    (
        "Page 6 - AI / LLM Governance & Human-in-the-Loop Safety (LLM-600)",
        [
            (
                "Rule LLM-601 (Constrained Structured Decoding): All LLM calls that drive program "
                "control flow or database writes must enforce native JSON Schema structured output "
                "(method='json_schema') validated through Pydantic v2 models. Free-form regex "
                "parsing of markdown LLM responses is prohibited."
            ),
            (
                "Rule LLM-602 (Mandatory Human-in-the-Loop Gate): Automated agents must never "
                "publish external Pull Request reviews or mutate external systems without pausing "
                "at a durable LangGraph interrupt() checkpoint first. Only explicit human resume "
                "commands (approve, edit, or reject) may complete publication."
            ),
            (
                "Rule LLM-603 (Grounded Policy Citations): Any compliance finding generated by the "
                "RAG auditor must cite the exact source PDF filename and 1-based page number "
                "retrieved from the vector index. Uncited policy claims are not permitted."
            ),
        ],
    ),
]


def build_policy_pdf(output_path: Path = OUTPUT_PDF) -> Path:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    pdf = FPDF()
    pdf.set_auto_page_break(auto=True, margin=18)

    for header, rules in POLICY_PAGES:
        pdf.add_page()
        pdf.set_font("Helvetica", style="B", size=14)
        pdf.multi_cell(0, 9, "DevGuard Engineering & Security Policy Handbook")
        pdf.ln(2)
        pdf.set_font("Helvetica", style="B", size=12)
        pdf.multi_cell(0, 8, header)
        pdf.ln(4)

        pdf.set_font("Helvetica", size=11)
        for rule_text in rules:
            pdf.multi_cell(0, 7, rule_text)
            pdf.ln(4)

    pdf.output(str(output_path))
    return output_path


if __name__ == "__main__":
    created = build_policy_pdf()
    print(f"Generated 6-page policy PDF at: {created}")
