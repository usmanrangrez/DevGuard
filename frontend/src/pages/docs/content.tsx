import type { ReactNode } from "react"
import { Link } from "react-router"
import { CodeBlock } from "@/components/copy-button"
import { C, Callout, Endpoint, H2, OL, P, Table, UL } from "@/pages/docs/prose"

export interface DocPage {
  slug: string
  group: string
  title: string
  description: string
  toc: { id: string; title: string }[]
  body: ReactNode
}

const ENV_EXAMPLE = `GROQ_API_KEY=gsk_...
GOOGLE_API_KEY=AIza...
# Optional: higher GitHub rate limits and private repositories
GITHUB_TOKEN=github_pat_...`

const RUN_BACKEND = `uv run python -m backend.main`
const RUN_FRONTEND = `cd frontend
npm install
npm run dev`

const SSE_EXAMPLE = `data: {"type": "started", "thread_id": "rev-7c41e09a2b"}

data: {"type": "progress", "data": {"node": "fetch_pr_diff", "status": "done", "chars": 18342}}

data: {"type": "token", "content": "{\\"verdict\\": \\"REQ"}

data: {"type": "awaiting_human", "thread_id": "rev-7c41e09a2b", "draft": {"verdict": "REQUEST_CHANGES", "summary": "...", "findings": [...]}}`

const SAMPLE_POLICY_COMMANDS = `uv run python scripts/generate_sample_policies.py
uv run python -m scripts.index_sample_policies`

const RESUME_EXAMPLE = `curl -X POST http://127.0.0.1:8000/api/reviews/rev-7c41e09a2b/resume \\
  -H "Content-Type: application/json" \\
  -d '{"action": "approve"}'`

const UPLOAD_EXAMPLE = `curl -X POST http://127.0.0.1:8000/api/policies/upload \\
  -F policy_id=eng-v1 \\
  -F file=@samples/devguard_engineering_policy.pdf`

export const DOC_PAGES: DocPage[] = [
  {
    slug: "introduction",
    group: "Getting started",
    title: "Introduction",
    description: "What DevGuard is, what it checks, and where you stay in control.",
    toc: [
      { id: "what-it-does", title: "What it does" },
      { id: "what-it-is-not", title: "What it is not" },
      { id: "next-steps", title: "Next steps" },
    ],
    body: (
      <>
        <H2 id="what-it-does">What it does</H2>
        <P>
          DevGuard reviews a GitHub pull request in two ways at once. A security audit looks for problems such as
          hardcoded secrets, injection and insecure authentication. A policy audit compares the change against your
          own engineering policy, which you upload as a PDF, and cites the page each rule came from.
        </P>
        <P>
          The two audits merge into one draft review with a verdict, a short summary and a list of findings. The run
          then pauses. You approve the draft, edit it, or reject it, and only then is it saved to the audit history.
        </P>
        <H2 id="what-it-is-not">What it is not</H2>
        <UL>
          <li>It doesn't post comments to GitHub. The published review lives in DevGuard's own audit history.</li>
          <li>It doesn't replace a human reviewer. Every draft waits for your decision.</li>
          <li>It reads the diff only, up to about 12,000 characters, not the whole repository.</li>
        </UL>
        <H2 id="next-steps">Next steps</H2>
        <UL>
          <li>
            <Link className="text-primary hover:underline" to="/docs/quickstart">Quickstart</Link>: run your first review in a few minutes.
          </li>
          <li>
            <Link className="text-primary hover:underline" to="/docs/how-it-works">How it works</Link>: the graph, step by step.
          </li>
          <li>
            <Link className="text-primary hover:underline" to="/docs/api-reference">API reference</Link>: every endpoint and event.
          </li>
        </UL>
      </>
    ),
  },
  {
    slug: "quickstart",
    group: "Getting started",
    title: "Quickstart",
    description: "Run the backend and the workbench, index the sample policy, and review a pull request.",
    toc: [
      { id: "requirements", title: "Requirements" },
      { id: "keys", title: "Add your API keys" },
      { id: "run", title: "Start both servers" },
      { id: "first-review", title: "Your first review" },
    ],
    body: (
      <>
        <H2 id="requirements">Requirements</H2>
        <UL>
          <li>Python 3.14 and <C>uv</C></li>
          <li>A recent Node.js LTS with <C>npm</C></li>
          <li>A Groq API key (for the model) and a Google AI API key (for embeddings)</li>
        </UL>
        <H2 id="keys">Add your API keys</H2>
        <P>
          Create a <C>.env</C> file in the project root. It's ignored by git; never commit it.
        </P>
        <div className="mt-4">
          <CodeBlock code={ENV_EXAMPLE} title=".env" />
        </div>
        <H2 id="run">Start both servers</H2>
        <P>From the project root, start the API. It listens on <C>http://127.0.0.1:8000</C>.</P>
        <div className="mt-4">
          <CodeBlock code={RUN_BACKEND} />
        </div>
        <P>In a second terminal, start the workbench. It opens on <C>http://localhost:5173</C>.</P>
        <div className="mt-4">
          <CodeBlock code={RUN_FRONTEND} />
        </div>
        <H2 id="first-review">Your first review</H2>
        <OL>
          <li>
            Open the workbench and choose <strong>Upload a policy</strong>. Use the policy ID <C>eng-v1</C>{" "}
            and the PDF at <C>samples/devguard_engineering_policy.pdf</C>.
          </li>
          <li>
            Click <strong>Buggy sample, PR #1</strong>, then <strong>Start review</strong>. Watch the branches draw as
            each step runs.
          </li>
          <li>When the draft appears, approve, edit or reject it. The result shows up in the audit history.</li>
        </OL>
        <Callout title="The workbench says the backend is offline">
          Check that the API is running on port 8000. The backend only accepts browser requests from{" "}
          <C>localhost:5173</C> and <C>127.0.0.1:5173</C>.
        </Callout>
      </>
    ),
  },
  {
    slug: "how-it-works",
    group: "Concepts",
    title: "How it works",
    description: "The LangGraph pipeline behind every review, from fetching the diff to your decision.",
    toc: [
      { id: "graph", title: "The graph" },
      { id: "fetch", title: "Fetching the diff" },
      { id: "audits", title: "Two audits in parallel" },
      { id: "draft", title: "Writing the draft" },
      { id: "pause", title: "The pause for your decision" },
    ],
    body: (
      <>
        <H2 id="graph">The graph</H2>
        <P>
          Each review is one run of a LangGraph state graph, defined in <C>backend/agent/graph.py</C>. The workbench
          draws it the way it runs:
        </P>
        <Table
          head={["Node", "What it does", "Streams"]}
          rows={[
            [<C>fetch_pr_diff</C>, "Downloads the changed files from the GitHub API", <C>chars</C>],
            [<C>security_audit</C>, "Finds security issues in the diff", <C>count</C>],
            [<C>policy_rag_audit</C>, "Checks the diff against your indexed policy", <C>count</C>],
            [<C>synthesize_review</C>, "Merges both lists into one draft", <><C>input_findings</C>, <C>verdict</C></>],
            [<C>publish_review</C>, "Pauses for you, then saves your decision", <C>decision</C>],
          ]}
        />
        <H2 id="fetch">Fetching the diff</H2>
        <P>
          DevGuard calls GitHub's pull request files endpoint and keeps only the patches that matter. Lock files
          (<C>package-lock.json</C>, <C>uv.lock</C> and others), minified files, source maps, images and PDFs are
          skipped. The remaining diff is capped at 12,000 characters.
        </P>
        <H2 id="audits">Two audits in parallel</H2>
        <P>
          After the fetch, the graph fans out. The security audit and the policy audit start together and each adds
          its findings to the shared state. The policy audit retrieves the four most relevant chunks of your policy
          and must copy their citation, such as <C>eng_policy.pdf · Page 2</C>, into each finding.
        </P>
        <H2 id="draft">Writing the draft</H2>
        <P>When both audits finish, the graph fans back in. The draft step removes duplicates and sets the verdict:</P>
        <UL>
          <li><strong>Request changes</strong> if any finding is high severity</li>
          <li><strong>Comment</strong> if there are only medium or low findings</li>
          <li><strong>Approve</strong> if there are no findings at all</li>
        </UL>
        <H2 id="pause">The pause for your decision</H2>
        <P>
          The last node calls LangGraph's <C>interrupt()</C>. The run stops and its state is checkpointed in SQLite
          (<C>data/devguard.db</C>), so a paused review survives a server restart. Resuming with approve, edit or
          reject finishes the run and writes the result to the audit history.
        </P>
      </>
    ),
  },
  {
    slug: "policies",
    group: "Concepts",
    title: "Policies",
    description: "How policy PDFs are indexed, searched and cited.",
    toc: [
      { id: "upload", title: "Uploading a policy" },
      { id: "indexing", title: "How indexing works" },
      { id: "retrieval", title: "Retrieval strategies" },
      { id: "samples", title: "Sample policies" },
    ],
    body: (
      <>
        <H2 id="upload">Uploading a policy</H2>
        <UL>
          <li>PDF only, up to 10 MB.</li>
          <li>The policy ID may contain letters, digits, <C>-</C> and <C>_</C>.</li>
          <li>Uploading again with the same ID replaces the previous index.</li>
        </UL>
        <H2 id="indexing">How indexing works</H2>
        <P>
          Each page's text is extracted, then split into chunks of about 800 characters with a 150-character overlap.
          The chunks are embedded with <C>gemini-embedding-001</C> and stored as <C>data/indexes/&lt;policy_id&gt;.json</C>.
          Every chunk remembers its file name and page number, which is where citations come from.
        </P>
        <Callout tone="warning" title="Scanned PDFs">
          Pages without a text layer produce no chunks. Run OCR on scanned policies before uploading them.
        </Callout>
        <H2 id="retrieval">Retrieval strategies</H2>
        <P>Set <C>RETRIEVAL_STRATEGY</C> in <C>.env</C>:</P>
        <Table
          head={["Value", "Behaviour"]}
          rows={[
            [<C>similarity</C>, "The four closest chunks. The default."],
            [<C>threshold</C>, <>Closest chunks scoring at least <C>RETRIEVAL_MIN_SCORE</C> (default 0.55).</>],
            [<C>mmr</C>, "Maximal marginal relevance: close chunks that aren't near-duplicates of each other."],
          ]}
        />
        <H2 id="samples">Sample policies</H2>
        <P>
          The repository ships six example policies in <C>samples/policies/</C>. Each rule has a stable ID and a
          severity, so findings can point at a specific rule and page.
        </P>
        <Table
          head={["Policy ID", "Covers"]}
          rows={[
            [<C>web-security</C>, "Access control, injection, authentication, configuration and SSRF"],
            [<C>data-protection</C>, "Personal data classification, encryption, logging, retention and deletion"],
            [<C>api-standards</C>, "Resource naming, versioning, errors, pagination, idempotency and contracts"],
            [<C>supply-chain</C>, "New dependencies, lock files, CI/CD integrity and vulnerability fix windows"],
            [<C>observability</C>, "Structured logging, what never to log, metrics, alerts and audit trails"],
            [<C>code-quality</C>, "Tests, error handling, pull request review and reversible migrations"],
          ]}
        />
        <P>Generate the PDFs, then index all six at once. Indexing needs <C>GOOGLE_API_KEY</C> in <C>.env</C>.</P>
        <div className="mt-4">
          <CodeBlock code={SAMPLE_POLICY_COMMANDS} />
        </div>
        <P>
          Once they're indexed, pick any of them from the <strong>Policy</strong> menu in the workbench. Choosing a
          policy that hasn't been indexed yet shows a "Policy index not found" error when you start the review.
        </P>
      </>
    ),
  },
  {
    slug: "github-access",
    group: "Concepts",
    title: "GitHub access",
    description: "Public pull requests work without a token. When you need one, and where it lives.",
    toc: [
      { id: "public", title: "Public pull requests" },
      { id: "token", title: "Adding a token" },
      { id: "per-user", title: "Per-user tokens" },
    ],
    body: (
      <>
        <H2 id="public">Public pull requests</H2>
        <P>
          DevGuard reads pull requests through the GitHub REST API. Public repositories work without any setup, but
          unauthenticated requests share a low rate limit per IP address. When you hit it, reviews fail with
          “GitHub API rate limit exceeded”.
        </P>
        <H2 id="token">Adding a token</H2>
        <P>
          Add <C>GITHUB_TOKEN</C> to <C>.env</C> and restart the backend. The token raises the rate limit and lets
          DevGuard read private repositories the token can access. Use a fine-grained personal access token limited
          to the repositories you review, with read-only access.
        </P>
        <Callout title="The token never reaches the browser">
          It's read from <C>.env</C> by the backend and sent only to <C>api.github.com</C>. The workbench never sees
          it.
        </Callout>
        <H2 id="per-user">Per-user tokens</H2>
        <P>
          Today one server token serves everyone. Letting each person bring their own token would need a backend
          change: an optional token field on <C>POST /api/reviews/start</C>, passed straight to the GitHub request
          and kept out of the checkpointed graph state so it's never written to disk.
        </P>
      </>
    ),
  },
  {
    slug: "workbench",
    group: "Using DevGuard",
    title: "The workbench",
    description: "Running reviews, reading findings and recording decisions.",
    toc: [
      { id: "running", title: "Running a review" },
      { id: "findings", title: "Reading findings" },
      { id: "deciding", title: "Approve, edit or reject" },
      { id: "history", title: "Audit history" },
    ],
    body: (
      <>
        <H2 id="running">Running a review</H2>
        <P>
          Paste a pull request URL in the form <C>https://github.com/owner/repo/pull/123</C> and choose Start review.
          The branch graph draws each step as it starts, and the event stream lists every event the server sends.
          Cancel stops the browser from listening; the server finishes the run on its own.
        </P>
        <H2 id="findings">Reading findings</H2>
        <UL>
          <li>The header shows the file and line hint the finding is anchored to.</li>
          <li>Severity is high, medium or low. Source is Security or Policy.</li>
          <li>Policy findings cite the PDF page they're based on.</li>
          <li>The suggested fix is shown as added lines.</li>
        </UL>
        <H2 id="deciding">Approve, edit or reject</H2>
        <Table
          head={["Action", "What happens"]}
          rows={[
            ["Approve and publish", "The draft is saved as it is."],
            ["Edit draft", "Change the verdict and summary, remove findings, then publish your version."],
            ["Reject", "Nothing is published. The rejection is still recorded in the history."],
          ]}
        />
        <H2 id="history">Audit history</H2>
        <P>
          Every decided review appears in the sidebar, newest first. Select one to see the saved draft, its verdict
          and your decision.
        </P>
      </>
    ),
  },
  {
    slug: "api-reference",
    group: "Reference",
    title: "API reference",
    description: "Every HTTP endpoint and server-sent event the backend exposes.",
    toc: [
      { id: "upload", title: "Upload a policy" },
      { id: "start", title: "Start a review" },
      { id: "events", title: "Stream events" },
      { id: "resume", title: "Resume a review" },
      { id: "list", title: "List reviews" },
      { id: "get", title: "Get a review" },
      { id: "health", title: "Health" },
    ],
    body: (
      <>
        <P>
          Base URL <C>http://127.0.0.1:8000</C>. Errors return <C>{`{"detail": "..."}`}</C>; validation errors
          (422) return a list of messages in <C>detail</C>.
        </P>
        <H2 id="upload">Upload a policy</H2>
        <Endpoint method="POST" path="/api/policies/upload" />
        <P>Multipart form with <C>policy_id</C> and <C>file</C> (a PDF up to 10 MB).</P>
        <div className="mt-4">
          <CodeBlock code={UPLOAD_EXAMPLE} />
        </div>
        <Table
          head={["Status", "Meaning"]}
          rows={[
            [<C>201</C>, <><C>{`{policy_id, filename, chunks_indexed}`}</C></>],
            [<C>400</C>, "Invalid policy ID, not a PDF, or the PDF couldn't be indexed"],
            [<C>413</C>, "The PDF is larger than 10 MB"],
            [<C>422</C>, "A form field is missing"],
          ]}
        />
        <H2 id="start">Start a review</H2>
        <Endpoint method="POST" path="/api/reviews/start" />
        <P>
          JSON body <C>{`{"pr_url": "...", "policy_id": "eng-v1"}`}</C>. Responds with a{" "}
          <C>text/event-stream</C>. Returns <C>400</C> for an invalid GitHub URL and <C>404</C> if the policy hasn't
          been indexed.
        </P>
        <H2 id="events">Stream events</H2>
        <P>Each event is one <C>data:</C> line of JSON followed by a blank line.</P>
        <Table
          head={["type", "Fields", "When"]}
          rows={[
            [<C>started</C>, <C>thread_id</C>, "First event of every run"],
            [<C>progress</C>, <><C>data.node</C>, <C>data.status</C>, extra counts</>, "A node starts or finishes"],
            [<C>token</C>, <C>content</C>, "The draft step streams model output"],
            [<C>awaiting_human</C>, <><C>thread_id</C>, <C>draft</C></>, "Last event: the run is paused for you"],
            [<C>error</C>, <C>detail</C>, "The run failed; the stream ends"],
          ]}
        />
        <div className="mt-4">
          <CodeBlock code={SSE_EXAMPLE} title="Example stream" />
        </div>
        <Callout title="Use fetch, not EventSource">
          The endpoint is a POST with a JSON body, which the browser's <C>EventSource</C> can't send. Read the
          response body as a stream instead, as <C>frontend/src/api/review-stream.ts</C> does.
        </Callout>
        <H2 id="resume">Resume a review</H2>
        <Endpoint method="POST" path="/api/reviews/{thread_id}/resume" />
        <P>
          JSON body <C>{`{"action": "approve" | "edit" | "reject", "edited_draft"?: ReviewDraft}`}</C>.{" "}
          <C>edited_draft</C> is required for <C>edit</C>.
        </P>
        <div className="mt-4">
          <CodeBlock code={RESUME_EXAMPLE} />
        </div>
        <Table
          head={["Status", "Meaning"]}
          rows={[
            [<C>200</C>, <><C>{`{thread_id, human_decision, published_result, draft}`}</C></>],
            [<C>400</C>, <><C>edit</C> without <C>edited_draft</C></>],
            [<C>404</C>, "Unknown thread"],
            [<C>409</C>, "The thread was already decided"],
          ]}
        />
        <H2 id="list">List reviews</H2>
        <Endpoint method="GET" path="/api/reviews" />
        <P>
          Returns decided reviews, newest first. Each record has <C>thread_id</C>, <C>pr_url</C>, <C>policy_id</C>,{" "}
          <C>verdict</C>, <C>human_decision</C>, <C>draft</C> and <C>created_at</C> (ISO 8601, UTC).
        </P>
        <H2 id="get">Get a review</H2>
        <Endpoint method="GET" path="/api/reviews/{thread_id}" />
        <P>One record, or <C>404</C> if it isn't in the history.</P>
        <H2 id="health">Health</H2>
        <Endpoint method="GET" path="/health" />
        <P>
          Returns <C>{`{"status": "ok", "llm_model": "...", "embedding_model": "..."}`}</C>.
        </P>
      </>
    ),
  },
  {
    slug: "configuration",
    group: "Reference",
    title: "Configuration",
    description: "Environment variables and where DevGuard keeps its data.",
    toc: [
      { id: "backend", title: "Backend variables" },
      { id: "frontend", title: "Frontend variables" },
      { id: "data", title: "Data on disk" },
    ],
    body: (
      <>
        <H2 id="backend">Backend variables</H2>
        <P>Set these in <C>.env</C> in the project root.</P>
        <Table
          head={["Variable", "Default", "Purpose"]}
          rows={[
            [<C>GROQ_API_KEY</C>, "None", "Required. Model access for audits and drafts."],
            [<C>GOOGLE_API_KEY</C>, "None", "Required. Embeddings for policy indexing and search."],
            [<C>GITHUB_TOKEN</C>, "None", "Optional. Higher rate limits and private repositories."],
            [<C>GROQ_MODEL</C>, <C>openai/gpt-oss-120b</C>, "Model used by every LLM step."],
            [<C>EMBEDDING_MODEL</C>, <C>gemini-embedding-001</C>, "Embedding model for policies."],
            [<C>RETRIEVAL_STRATEGY</C>, <C>similarity</C>, <><C>similarity</C>, <C>threshold</C> or <C>mmr</C>.</>],
            [<C>RETRIEVAL_MIN_SCORE</C>, <C>0.55</C>, <>Cut-off for the <C>threshold</C> strategy.</>],
          ]}
        />
        <H2 id="frontend">Frontend variables</H2>
        <Table
          head={["Variable", "Default", "Purpose"]}
          rows={[[<C>VITE_API_BASE_URL</C>, <C>http://127.0.0.1:8000</C>, "Where the workbench sends API requests."]]}
        />
        <Callout tone="warning" title="Never put secrets in VITE_ variables">
          Anything prefixed with <C>VITE_</C> is bundled into the browser code and visible to anyone using the app.
        </Callout>
        <H2 id="data">Data on disk</H2>
        <Table
          head={["Path", "Contents"]}
          rows={[
            [<C>data/policies/</C>, "Uploaded policy PDFs"],
            [<C>data/indexes/</C>, "One embedded index per policy ID"],
            [<C>data/devguard.db</C>, "LangGraph checkpoints and the audit history"],
          ]}
        />
        <P>The whole <C>data/</C> folder is ignored by git.</P>
      </>
    ),
  },
]

export const DOC_GROUPS = ["Getting started", "Concepts", "Using DevGuard", "Reference"]
