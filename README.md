<p align="center">
  <img src="frontend/public/favicon.svg" width="64" height="64" alt="DevGuard logo" />
</p>

<h1 align="center">DevGuard</h1>

<p align="center">
  <strong>Catch the risky change before it merges.</strong><br />
  AI review for GitHub pull requests: a security audit and a check against <em>your own</em> engineering policy,<br />
  run in parallel, with a human decision before anything is saved.
</p>

<p align="center">
  <img alt="Python 3.14" src="https://img.shields.io/badge/python-3.14-2459DB?logo=python&logoColor=white" />
  <img alt="FastAPI" src="https://img.shields.io/badge/FastAPI-SSE-2459DB?logo=fastapi&logoColor=white" />
  <img alt="LangGraph" src="https://img.shields.io/badge/LangGraph-human--in--the--loop-2459DB" />
  <img alt="React 19" src="https://img.shields.io/badge/React-19-2459DB?logo=react&logoColor=white" />
  <img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-11141A" />
</p>

<p align="center">
  <a href="#quickstart">Quickstart</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#api">API</a> ·
  <a href="#sample-policies">Sample policies</a> ·
  <a href="#roadmap">Roadmap</a>
</p>

<p align="center">
  <img src="docs/images/landing.png" alt="DevGuard landing page with the animated branch graph of a review" width="900" />
</p>

## Why DevGuard

Most AI review bots post whatever the model says. DevGuard is built for teams that need to trust the result:

- **Your rules, cited by page.** Upload your engineering policy as a PDF. Policy findings quote the file and page they came from, so nobody has to take the model's word for it.
- **Security and policy in parallel.** Two audits run as parallel branches of a LangGraph graph and merge into one deduplicated draft.
- **A human signs off.** The run pauses before publishing. You approve the draft, edit it (verdict, summary, each finding), or reject it.
- **Survives restarts.** The paused run is checkpointed, so you can close the tab or restart the server and decide later.
- **You can watch it think.** The workbench draws the run as a git graph and shows every server-sent event as it arrives.

## Screens

<table>
  <tr>
    <td width="50%"><img src="docs/images/workbench-dark.png" alt="Workbench: live branch graph and event stream" /></td>
    <td width="50%"><img src="docs/images/decision-dark.png" alt="Decision gate: verdict, findings anchored to files, approve, edit or reject" /></td>
  </tr>
  <tr>
    <td align="center"><sub>The review runs as a git graph, fed by the live event stream</sub></td>
    <td align="center"><sub>Findings read like GitHub review comments; you make the call</sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/images/docs.png" alt="Built-in documentation" /></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><sub>Built-in docs at <code>/docs</code>. Light and dark themes throughout. Screens use example data.</sub></td>
  </tr>
</table>

## How it works

```mermaid
flowchart LR
    PR([Pull request URL]) --> F[fetch_pr_diff<br/>GitHub API, noise filtered]
    F --> S[security_audit<br/>OWASP-style checks]
    F --> P[policy_rag_audit<br/>retrieves your policy, cites pages]
    S --> D[synthesize_review<br/>dedupe + verdict]
    P --> D
    D --> H{{publish_review<br/>interrupt: waits for you}}
    H -->|approve / edit| SAVED[(Audit history)]
    H -->|reject| SAVED
```

| Step | What happens |
|---|---|
| **Fetch** | Downloads the PR's changed files. Lock files, minified bundles, maps and images are skipped; the diff is capped at 12,000 characters. |
| **Audit** | `security_audit` and `policy_rag_audit` start in the same step. The policy audit retrieves the most relevant chunks of your PDF (similarity, threshold or MMR). |
| **Draft** | Findings are merged and deduplicated. Any high finding means *Request changes*, only medium/low means *Comment*, none means *Approve*. Output is constrained by JSON Schema and validated with Pydantic. |
| **Decide** | LangGraph `interrupt()` pauses the run. Resuming with `approve`, `edit` or `reject` writes the result to the audit history. |

## Quickstart

**You need:** Python 3.14 with [`uv`](https://docs.astral.sh/uv/), a recent Node.js LTS, a [Groq](https://console.groq.com) API key and a [Google AI](https://aistudio.google.com) API key.

```bash
git clone https://github.com/usmanrangrez/DevGuard.git
cd DevGuard
```

Create `.env` in the project root (it is git-ignored):

```bash
GROQ_API_KEY=gsk_...
GOOGLE_API_KEY=AIza...
# Optional: higher GitHub rate limits and private repositories
GITHUB_TOKEN=github_pat_...
```

Start the API and the workbench in two terminals:

```bash
uv run python -m backend.main            # http://127.0.0.1:8000
```

```bash
cd frontend && npm install && npm run dev  # http://localhost:5173
```

Open the workbench, upload `samples/devguard_engineering_policy.pdf` as `eng-v1`, click **Buggy sample, PR #1** and **Start review**.

## Sample policies

Seven example policies ship with the repo, written for DevGuard. Every rule has an ID and a severity (for example `INJ-201 Parameterised Queries, HIGH`) so findings can point at a specific rule and page.

| Policy ID | Covers |
|---|---|
| `eng-v1` | Secrets, SQL, outbound HTTP, LLM safety and citations |
| `web-security` | Access control, injection, authentication, configuration, SSRF |
| `data-protection` | Personal data classification, encryption, logging, retention, deletion |
| `api-standards` | Naming, versioning, errors, pagination, idempotency, contracts |
| `supply-chain` | New dependencies, lock files, CI/CD integrity, fix windows |
| `observability` | Structured logs, what never to log, metrics, audit trails |
| `code-quality` | Tests, error handling, review rules, reversible migrations |

```bash
uv run python scripts/generate_sample_policies.py   # writes samples/policies/*.pdf
uv run python -m scripts.index_sample_policies      # embeds all of them (needs GOOGLE_API_KEY)
```

The PDFs are also readable in the browser from the workbench's policy menu.

## API

Base URL `http://127.0.0.1:8000`. Full reference with examples at `/docs/api-reference` in the app.

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/api/policies/upload` | Index a policy PDF (`policy_id`, `file`, up to 10 MB) |
| `POST` | `/api/reviews/start` | Start a review; responds with a `text/event-stream` |
| `POST` | `/api/reviews/{thread_id}/resume` | `approve`, `edit` (with `edited_draft`) or `reject` |
| `GET` | `/api/reviews` | Audit history, newest first |
| `GET` | `/api/reviews/{thread_id}` | One saved review |
| `GET` | `/health` | Status and configured models |

Stream events: `started` → `progress` (per node) → `token` (draft being written) → `awaiting_human` with the draft, or `error`.

## Project structure

```text
backend/
  agent/        LangGraph graph, nodes and state
  api/          FastAPI routes (REST + SSE)
  services/     GitHub client, policy RAG, review store
  schemas/      Pydantic models shared by API and graph
frontend/
  src/pages/    landing, workbench, docs
  src/components/  branch graph, event log, decision gate, findings
  DESIGN.md     the design system every UI change follows
samples/        sample policies
scripts/        policy generation and indexing
```

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `GROQ_API_KEY` | | Required. Model for audits and drafts |
| `GOOGLE_API_KEY` | | Required. Embeddings for policies |
| `GITHUB_TOKEN` | | Optional. Rate limits and private repos |
| `GROQ_MODEL` | `openai/gpt-oss-120b` | Model used by every LLM step |
| `EMBEDDING_MODEL` | `gemini-embedding-001` | Policy embeddings |
| `RETRIEVAL_STRATEGY` | `similarity` | `similarity`, `threshold` or `mmr` |
| `VITE_API_BASE_URL` | `http://127.0.0.1:8000` | Where the frontend sends requests |

## Deploying

The backend runs anywhere that can run Python. Two things to know for hosts with an ephemeral disk such as Render's free tier:

- **SQLite resets on restart.** The audit history, paused reviews and policy indexes live in `data/`. Postgres support is on the roadmap.
- **Free instances sleep.** `.github/workflows/keep-alive.yml` pings `/health` every 10 minutes. Set the repository variable `BACKEND_URL` to your service URL to turn it on.

## Roadmap

- [ ] Postgres for checkpoints and the audit history
- [ ] Post approved reviews to GitHub as inline comments (allowlisted repos, then a GitHub App)
- [ ] Evaluation harness: planted-defect PRs, published recall and citation accuracy
- [ ] Compliance evidence export (who approved what, with policy citations)
- [ ] MCP server so coding agents can run DevGuard before opening a PR
- [ ] Rate limiting and access keys for public deployments

## Author

Built by **Usman Rangrez**, a software engineer in Dortmund studying for an M.Sc. in Digital Transformation at FH Dortmund. Before that: splitting a lending monolith into microservices, migrating 800K users to PostgreSQL and working through ISO 27001 security findings. DevGuard brings that security work to LLM agents.

[Portfolio](https://usmanrangrez.dev) · [LinkedIn](https://www.linkedin.com/in/usmanrangrez/) · [GitHub](https://github.com/usmanrangrez)

## Licence

[MIT](LICENSE)
