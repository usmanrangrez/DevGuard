"""Generate six sample engineering policies as PDFs in samples/policies/.

Each policy is original text written for DevGuard demos. Rules carry stable IDs
(for example SEC-101) and concrete, diff-checkable wording so the policy RAG
auditor can match them against pull requests and cite the page.

Run: uv run python scripts/generate_sample_policies.py
"""

import shutil
from dataclasses import dataclass
from pathlib import Path

from fpdf import FPDF

PROJECT_ROOT = Path(__file__).resolve().parents[1]
OUTPUT_DIR = PROJECT_ROOT / "samples" / "policies"
# The workbench serves copies so visitors can open them in the browser.
PUBLIC_DIR = PROJECT_ROOT / "frontend" / "public" / "policies"


@dataclass(frozen=True)
class Policy:
    policy_id: str
    title: str
    scope: str
    pages: list[tuple[str, list[str]]]


POLICIES: list[Policy] = [
    Policy(
        policy_id="web-security",
        title="Web Application Security Policy",
        scope=(
            "Applies to every service that handles HTTP requests. Aligned with the OWASP Top 10 "
            "categories. Violations of a HIGH rule block merge."
        ),
        pages=[
            (
                "Section 1 - Access Control (AC-100)",
                [
                    (
                        "Rule AC-101 (Deny by Default, HIGH): Every new route or handler must enforce "
                        "authentication and an explicit permission check before reading or changing data. "
                        "Routes that are intentionally public must be listed in the PUBLIC_ROUTES allowlist "
                        "with a comment explaining why."
                    ),
                    (
                        "Rule AC-102 (Object-Level Authorization, HIGH): Loading a record by an ID taken from "
                        "the URL, query string or body must also check that the record belongs to the caller's "
                        "account or tenant. Fetching by ID alone is an insecure direct object reference."
                    ),
                    (
                        "Rule AC-103 (No Client-Side Trust, HIGH): Roles, prices, discounts and account IDs "
                        "sent by the client must never be trusted. The server derives them from the session "
                        "or the database."
                    ),
                ],
            ),
            (
                "Section 2 - Injection and Input Handling (INJ-200)",
                [
                    (
                        "Rule INJ-201 (Parameterised Queries, HIGH): SQL must use driver placeholders "
                        "('?', '%s' or named parameters). Building SQL with f-strings, format() or string "
                        "concatenation is forbidden, including for ORDER BY and LIMIT values."
                    ),
                    (
                        "Rule INJ-202 (No Shell Strings, HIGH): subprocess calls must pass an argument list "
                        "and must not use shell=True. os.system and os.popen are forbidden in application code."
                    ),
                    (
                        "Rule INJ-203 (Safe Deserialisation, HIGH): pickle, marshal, yaml.load without "
                        "SafeLoader and eval/exec must never process data that came from users, queues or "
                        "external APIs."
                    ),
                    (
                        "Rule INJ-204 (Output Encoding, MEDIUM): HTML responses must rely on the template "
                        "engine's auto-escaping. In React, dangerouslySetInnerHTML is allowed only with "
                        "content sanitised by DOMPurify in the same module."
                    ),
                ],
            ),
            (
                "Section 3 - Authentication and Sessions (AUTH-300)",
                [
                    (
                        "Rule AUTH-301 (Password Storage, HIGH): Passwords are hashed with argon2id or bcrypt "
                        "(cost 12 or higher). MD5, SHA-1, SHA-256 without a key-stretching function, or "
                        "reversible encryption of passwords are forbidden."
                    ),
                    (
                        "Rule AUTH-302 (Token Validation, HIGH): JWTs must be verified with an explicit "
                        "algorithm allowlist. Accepting alg=none or disabling signature verification, even "
                        "in tests that share production code paths, is forbidden."
                    ),
                    (
                        "Rule AUTH-303 (Cookie Flags, MEDIUM): Session cookies must set HttpOnly, Secure and "
                        "SameSite=Lax or Strict."
                    ),
                    (
                        "Rule AUTH-304 (Rate Limits on Credentials, MEDIUM): Login, password reset and OTP "
                        "endpoints must be rate limited per account and per IP address."
                    ),
                ],
            ),
            (
                "Section 4 - Configuration, Cryptography and SSRF (CFG-400)",
                [
                    (
                        "Rule CFG-401 (Debug Off, HIGH): DEBUG=True, stack traces in HTTP responses and "
                        "wildcard CORS ('*' together with credentials) must never reach production config."
                    ),
                    (
                        "Rule CFG-402 (Approved Cryptography, HIGH): Use AES-GCM or ChaCha20-Poly1305 for "
                        "encryption and the secrets module for tokens. ECB mode, DES, RC4 and random.random() "
                        "for security values are forbidden."
                    ),
                    (
                        "Rule CFG-403 (Outbound URL Allowlist, HIGH): Server-side requests to URLs supplied by "
                        "users must parse the URL, require https and check the hostname against an allowlist. "
                        "Requests to internal addresses (127.0.0.0/8, 10.0.0.0/8, 169.254.169.254) are blocked."
                    ),
                    (
                        "Rule CFG-404 (Security Headers, LOW): HTML responses set Content-Security-Policy, "
                        "X-Content-Type-Options: nosniff and Referrer-Policy."
                    ),
                ],
            ),
        ],
    ),
    Policy(
        policy_id="data-protection",
        title="Personal Data Protection Policy",
        scope=(
            "Applies to any code that collects, stores, logs or transfers personal data of customers "
            "or employees. Written to support GDPR obligations; legal questions go to the DPO."
        ),
        pages=[
            (
                "Section 1 - Classification and Minimisation (PD-100)",
                [
                    (
                        "Rule PD-101 (Classify New Fields, MEDIUM): Every new database column or API field "
                        "that can identify a person (name, email, phone, address, IP address, national ID, "
                        "date of birth) must be marked as personal data in the schema comment or model "
                        "docstring."
                    ),
                    (
                        "Rule PD-102 (Collect Only What Is Needed, MEDIUM): A pull request that adds a new "
                        "personal data field must state its purpose in the description. Collecting data "
                        "'for later' is not a valid purpose."
                    ),
                    (
                        "Rule PD-103 (Special Categories, HIGH): Health, biometric, religious, political or "
                        "trade-union data may not be stored without an approved data protection impact "
                        "assessment reference in the code comment."
                    ),
                ],
            ),
            (
                "Section 2 - Storage and Encryption (PD-200)",
                [
                    (
                        "Rule PD-201 (Encrypt at Rest, HIGH): National ID numbers, bank account numbers and "
                        "passport numbers must be encrypted at field level (for example pgcrypto or an "
                        "application-level AES-GCM helper) in addition to disk encryption."
                    ),
                    (
                        "Rule PD-202 (No Personal Data in URLs, HIGH): Emails, phone numbers and IDs of "
                        "people must not appear in URL paths or query strings, because URLs end up in "
                        "proxy logs, browser history and analytics."
                    ),
                    (
                        "Rule PD-203 (Masking in Responses, MEDIUM): API responses show only the last four "
                        "characters of identifiers such as IBANs and national IDs unless the endpoint is "
                        "explicitly for the data subject."
                    ),
                ],
            ),
            (
                "Section 3 - Logging, Analytics and Third Parties (PD-300)",
                [
                    (
                        "Rule PD-301 (No Personal Data in Logs, HIGH): Log statements must not include "
                        "emails, names, phone numbers, addresses, tokens or full request bodies. Log an "
                        "internal user ID instead."
                    ),
                    (
                        "Rule PD-302 (Third-Party SDKs, HIGH): Adding an analytics, tracking or AI SDK that "
                        "receives personal data requires a signed data processing agreement reference in "
                        "the PR description."
                    ),
                    (
                        "Rule PD-303 (Transfers Outside the EU, HIGH): Sending personal data to an endpoint "
                        "hosted outside the EU/EEA requires an approved transfer mechanism recorded in "
                        "docs/data-transfers.md."
                    ),
                ],
            ),
            (
                "Section 4 - Retention, Deletion and Data Subject Requests (PD-400)",
                [
                    (
                        "Rule PD-401 (Retention Period, MEDIUM): Every table holding personal data must have "
                        "a documented retention period and a scheduled job or TTL that enforces it."
                    ),
                    (
                        "Rule PD-402 (Real Deletion, HIGH): 'Delete my account' must erase or irreversibly "
                        "anonymise personal data within 30 days, including search indexes, caches and "
                        "backups on their normal rotation. A soft-delete flag alone is not compliant."
                    ),
                    (
                        "Rule PD-403 (Export on Request, MEDIUM): Data subject export must return all "
                        "personal data in a machine-readable format (JSON or CSV)."
                    ),
                ],
            ),
        ],
    ),
    Policy(
        policy_id="api-standards",
        title="REST API Design Standards",
        scope=(
            "Applies to every public and internal HTTP API. The goal is predictable, safe-to-retry "
            "interfaces that clients can depend on."
        ),
        pages=[
            (
                "Section 1 - Resources and Versioning (API-100)",
                [
                    (
                        "Rule API-101 (Plural Nouns, LOW): Resource paths use plural nouns in kebab-case "
                        "(/api/v1/payment-methods). Verbs in paths (/getUser, /createOrder) are not allowed."
                    ),
                    (
                        "Rule API-102 (Versioned Paths, MEDIUM): Every public endpoint lives under a major "
                        "version prefix (/api/v1/). Removing or renaming a field is a breaking change and "
                        "requires a new major version."
                    ),
                    (
                        "Rule API-103 (Correct Methods, MEDIUM): GET must never change state. Use POST to "
                        "create, PATCH for partial updates, PUT for full replacement and DELETE to remove."
                    ),
                ],
            ),
            (
                "Section 2 - Errors and Status Codes (API-200)",
                [
                    (
                        "Rule API-201 (Problem Details, MEDIUM): Error responses use the RFC 9457 problem "
                        "details shape (type, title, status, detail) with Content-Type "
                        "application/problem+json."
                    ),
                    (
                        "Rule API-202 (Accurate Status Codes, MEDIUM): Validation errors return 400 or 422, "
                        "missing authentication 401, missing permission 403, unknown resources 404 and "
                        "conflicts 409. Returning 200 with an error flag in the body is forbidden."
                    ),
                    (
                        "Rule API-203 (No Internals in Errors, HIGH): Error bodies must not contain stack "
                        "traces, SQL text, file paths or upstream API responses."
                    ),
                ],
            ),
            (
                "Section 3 - Lists, Retries and Limits (API-300)",
                [
                    (
                        "Rule API-301 (Paginate Every List, MEDIUM): Endpoints that return collections must "
                        "paginate with a limit (default 50, maximum 200) and a cursor. Unbounded list "
                        "queries are forbidden."
                    ),
                    (
                        "Rule API-302 (Idempotency Keys, HIGH): POST endpoints that move money, send messages "
                        "or create orders must accept an Idempotency-Key header and return the original "
                        "result for repeated keys."
                    ),
                    (
                        "Rule API-303 (Rate Limiting, MEDIUM): Public endpoints return 429 with a "
                        "Retry-After header when a client exceeds its quota."
                    ),
                    (
                        "Rule API-304 (Timeouts on Long Work, MEDIUM): Work that can exceed 10 seconds runs "
                        "as a background job or a streamed response, never as a blocking request."
                    ),
                ],
            ),
            (
                "Section 4 - Contracts and Documentation (API-400)",
                [
                    (
                        "Rule API-401 (OpenAPI Is the Contract, MEDIUM): Every endpoint change updates the "
                        "OpenAPI schema in the same pull request. Request and response bodies are typed "
                        "models, not untyped dictionaries."
                    ),
                    (
                        "Rule API-402 (Deprecation Window, LOW): Deprecated endpoints send a Deprecation "
                        "header and stay available for at least 90 days after the announcement."
                    ),
                    (
                        "Rule API-403 (Timestamps, LOW): Times are ISO 8601 strings in UTC with an explicit "
                        "offset or Z suffix."
                    ),
                ],
            ),
        ],
    ),
    Policy(
        policy_id="supply-chain",
        title="Dependency and Supply Chain Policy",
        scope=(
            "Applies to application dependencies, container images and CI/CD configuration. "
            "The aim is to know exactly what we ship and where it came from."
        ),
        pages=[
            (
                "Section 1 - Adding Dependencies (DEP-100)",
                [
                    (
                        "Rule DEP-101 (Justify New Packages, MEDIUM): A pull request that adds a runtime "
                        "dependency must say why existing code or the standard library is not enough."
                    ),
                    (
                        "Rule DEP-102 (Check the Name, HIGH): New package names must be checked for "
                        "typosquatting (for example 'reqeusts', 'python-dateutils'). Packages with fewer "
                        "than 1,000 weekly downloads need a second reviewer."
                    ),
                    (
                        "Rule DEP-103 (Licences, HIGH): Only MIT, BSD, Apache-2.0, ISC and MPL-2.0 licences "
                        "are pre-approved. GPL and AGPL dependencies in shipped code need legal approval."
                    ),
                ],
            ),
            (
                "Section 2 - Pinning and Lock Files (DEP-200)",
                [
                    (
                        "Rule DEP-201 (Commit Lock Files, HIGH): package-lock.json, uv.lock, poetry.lock and "
                        "similar files must be committed and updated in the same PR as the manifest change."
                    ),
                    (
                        "Rule DEP-202 (No Floating Versions in Production, MEDIUM): Docker base images use a "
                        "specific tag or digest, never 'latest'. Install commands in Dockerfiles use the "
                        "lock file (npm ci, uv sync --frozen)."
                    ),
                    (
                        "Rule DEP-203 (Official Registries Only, HIGH): Dependencies are installed from the "
                        "official registry or the internal mirror. Installing from Git URLs, tarball URLs "
                        "or personal forks requires security approval."
                    ),
                ],
            ),
            (
                "Section 3 - CI/CD Integrity (CI-300)",
                [
                    (
                        "Rule CI-301 (Pin Actions by SHA, HIGH): Third-party GitHub Actions are referenced by "
                        "full commit SHA, not by a mutable tag such as @v4 or @main."
                    ),
                    (
                        "Rule CI-302 (Least-Privilege Tokens, HIGH): Workflows declare explicit "
                        "'permissions:' with read-only defaults. 'pull_request_target' must not check out "
                        "or run code from the pull request."
                    ),
                    (
                        "Rule CI-303 (No Secrets in Logs, HIGH): Workflows must not echo secrets or run "
                        "commands with 'set -x' while secrets are in the environment."
                    ),
                ],
            ),
            (
                "Section 4 - Vulnerabilities and SBOM (VUL-400)",
                [
                    (
                        "Rule VUL-401 (Fix Windows, HIGH): Known vulnerabilities in dependencies are fixed "
                        "within 7 days for critical, 30 days for high and 90 days for medium severity."
                    ),
                    (
                        "Rule VUL-402 (No Ignored Advisories Without Expiry, MEDIUM): Suppressing an audit "
                        "warning requires an expiry date and a ticket link in the ignore file."
                    ),
                    (
                        "Rule VUL-403 (SBOM per Release, LOW): Every release publishes a CycloneDX or SPDX "
                        "software bill of materials."
                    ),
                ],
            ),
        ],
    ),
    Policy(
        policy_id="observability",
        title="Logging, Monitoring and Audit Policy",
        scope=(
            "Applies to all services running in staging or production. Good telemetry lets us "
            "detect incidents early without leaking sensitive data."
        ),
        pages=[
            (
                "Section 1 - Structured Logging (LOG-100)",
                [
                    (
                        "Rule LOG-101 (Use the Logger, MEDIUM): Application code logs through the shared "
                        "structured logger. print() and console.log are not allowed in production code paths."
                    ),
                    (
                        "Rule LOG-102 (Structured Fields, LOW): Log events are JSON with timestamp, level, "
                        "service, event name and request_id fields. Do not build log messages by "
                        "concatenating variables into free text."
                    ),
                    (
                        "Rule LOG-103 (Correct Levels, LOW): ERROR is for failures that need attention, "
                        "WARNING for recoverable problems, INFO for business events. Logging expected "
                        "validation failures at ERROR is not allowed."
                    ),
                ],
            ),
            (
                "Section 2 - What Must Never Be Logged (LOG-200)",
                [
                    (
                        "Rule LOG-201 (No Secrets, HIGH): Passwords, API keys, tokens, session cookies, "
                        "Authorization headers and private keys must never be logged, including in debug "
                        "statements."
                    ),
                    (
                        "Rule LOG-202 (No Full Payloads, HIGH): Request and response bodies, uploaded files "
                        "and database rows must not be logged in full. Log their size and an identifier."
                    ),
                    (
                        "Rule LOG-203 (Exceptions with Context, MEDIUM): Caught exceptions are logged once "
                        "with logger.exception and a request_id. Silently swallowing exceptions (except: "
                        "pass) is forbidden."
                    ),
                ],
            ),
            (
                "Section 3 - Metrics, Tracing and Alerts (MON-300)",
                [
                    (
                        "Rule MON-301 (Golden Signals, MEDIUM): Every new service exposes request rate, error "
                        "rate and latency (p50, p95, p99) metrics."
                    ),
                    (
                        "Rule MON-302 (Propagate Trace Context, LOW): Outbound HTTP calls and queue messages "
                        "forward the W3C traceparent header."
                    ),
                    (
                        "Rule MON-303 (Actionable Alerts, MEDIUM): Every alert links to a runbook and fires "
                        "on user-visible symptoms, not on single failed requests."
                    ),
                ],
            ),
            (
                "Section 4 - Audit Trail (AUD-400)",
                [
                    (
                        "Rule AUD-401 (Record Sensitive Actions, HIGH): Logins, permission changes, data "
                        "exports, deletions and payment changes write an audit event with actor, action, "
                        "target, timestamp (UTC) and outcome."
                    ),
                    (
                        "Rule AUD-402 (Append-Only, HIGH): Audit records are never updated or deleted by "
                        "application code. Corrections are new events."
                    ),
                    (
                        "Rule AUD-403 (Retention, MEDIUM): Audit events are kept for at least one year and "
                        "stored separately from application logs."
                    ),
                ],
            ),
        ],
    ),
    Policy(
        policy_id="code-quality",
        title="Testing and Code Review Standards",
        scope=(
            "Applies to every pull request in every repository. Reviews protect quality; they are "
            "not a formality."
        ),
        pages=[
            (
                "Section 1 - Tests (TST-100)",
                [
                    (
                        "Rule TST-101 (Tests for New Behaviour, MEDIUM): New features and bug fixes include "
                        "automated tests. A bug fix includes a test that fails without the fix."
                    ),
                    (
                        "Rule TST-102 (No Disabled Tests, MEDIUM): Skipped or commented-out tests (skip, "
                        "xfail, it.skip, describe.only) require a ticket link and an expiry date."
                    ),
                    (
                        "Rule TST-103 (Deterministic Tests, LOW): Tests must not depend on real network "
                        "calls, the current time or random values without a fixed seed."
                    ),
                ],
            ),
            (
                "Section 2 - Code Correctness (CQ-200)",
                [
                    (
                        "Rule CQ-201 (Explicit Error Handling, MEDIUM): Catch specific exceptions. Bare "
                        "'except:' and 'except Exception:' without re-raising or logging are forbidden."
                    ),
                    (
                        "Rule CQ-202 (Typed Public Functions, LOW): Public functions and methods in Python "
                        "have type hints for parameters and return values; TypeScript code must not use "
                        "'any' without a comment explaining why."
                    ),
                    (
                        "Rule CQ-203 (No Dead Code, LOW): Commented-out code blocks and unused imports are "
                        "removed before merge."
                    ),
                    (
                        "Rule CQ-204 (Resource Cleanup, MEDIUM): Files, connections and locks are released "
                        "with context managers or try/finally."
                    ),
                ],
            ),
            (
                "Section 3 - Pull Requests and Review (REV-300)",
                [
                    (
                        "Rule REV-301 (Small PRs, LOW): Pull requests should change fewer than 400 lines of "
                        "non-generated code. Larger changes are split or explained in the description."
                    ),
                    (
                        "Rule REV-302 (Two Eyes, HIGH): No one merges their own pull request into a protected "
                        "branch without at least one approving review from someone else."
                    ),
                    (
                        "Rule REV-303 (Clear Description, LOW): The description says what changed, why, and "
                        "how it was tested."
                    ),
                ],
            ),
            (
                "Section 4 - Releases and Migrations (REL-400)",
                [
                    (
                        "Rule REL-401 (Reversible Migrations, HIGH): Database migrations include a working "
                        "downgrade or a documented manual rollback, and never drop a column in the same "
                        "release that stops writing to it."
                    ),
                    (
                        "Rule REL-402 (Feature Flags for Risky Changes, MEDIUM): Changes to payment, "
                        "authentication or data deletion flows ship behind a feature flag."
                    ),
                    (
                        "Rule REL-403 (Generated Files, LOW): Generated and minified files are not edited by "
                        "hand and are excluded from review diffs."
                    ),
                ],
            ),
        ],
    ),
]


def _ascii(text: str) -> str:
    # fpdf's core Helvetica font is Latin-1 only; keep the source plain ASCII.
    text.encode("latin-1")
    return text


def build_policy_pdf(policy: Policy, output_dir: Path = OUTPUT_DIR) -> Path:
    output_dir.mkdir(parents=True, exist_ok=True)
    output_path = output_dir / f"{policy.policy_id}.pdf"

    pdf = FPDF()
    pdf.set_auto_page_break(auto=True, margin=18)
    pdf.set_title(policy.title)
    pdf.set_author("DevGuard sample policies")

    for index, (section, rules) in enumerate(policy.pages):
        pdf.add_page()
        pdf.set_font("Helvetica", style="B", size=14)
        pdf.multi_cell(0, 9, _ascii(f"{policy.title} (policy id: {policy.policy_id})"))
        if index == 0:
            pdf.ln(1)
            pdf.set_font("Helvetica", style="I", size=10)
            pdf.multi_cell(0, 6, _ascii(policy.scope))
        pdf.ln(3)
        pdf.set_font("Helvetica", style="B", size=12)
        pdf.multi_cell(0, 8, _ascii(section))
        pdf.ln(3)
        pdf.set_font("Helvetica", size=11)
        for rule in rules:
            pdf.multi_cell(0, 7, _ascii(rule))
            pdf.ln(3)

    pdf.output(str(output_path))
    return output_path


if __name__ == "__main__":
    PUBLIC_DIR.mkdir(parents=True, exist_ok=True)
    for policy in POLICIES:
        path = build_policy_pdf(policy)
        shutil.copyfile(path, PUBLIC_DIR / path.name)
        print(
            f"{policy.policy_id:16} {len(policy.pages)} pages  {path.relative_to(PROJECT_ROOT)}"
        )
