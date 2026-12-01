import { useRef, useState } from "react"
import { useInView } from "motion/react"
import { HugeiconsIcon } from "@hugeicons/react"
import { ArrowRight01Icon, Cancel01Icon, PencilEdit02Icon, Tick02Icon } from "@hugeicons/core-free-icons"
import { Link } from "react-router"
import type { Finding } from "@/api/types"
import { BranchGraph } from "@/components/branch-graph"
import { CodeBlock } from "@/components/copy-button"
import { EventLog } from "@/components/event-log"
import { FindingItem } from "@/components/finding-item"
import { SlidingTabs } from "@/components/motion/sliding-tabs"
import { TextReveal } from "@/components/motion/text-reveal"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { Button } from "@/components/ui/button"
import { useDemoRun } from "@/lib/demo-run"

const SAMPLE_FINDINGS: Record<"security" | "policy", Finding> = {
  security: {
    source: "security",
    severity: "HIGH",
    file_path: "app/config.py",
    line_hint: "L12",
    title: "Hardcoded API secret committed to source",
    explanation:
      "A live-looking secret key is assigned as a string literal. Anyone with read access to the repository, or its history, can use it.",
    suggested_fix: 'API_KEY = os.environ["DEVGUARD_API_KEY"]',
    policy_citation: null,
  },
  policy: {
    source: "policy_rag",
    severity: "MEDIUM",
    file_path: "app/routes/users.py",
    line_hint: "L40-L52",
    title: "Raw SQL built with string formatting",
    explanation:
      "The query interpolates user input with an f-string. Your engineering policy requires parameterised queries for anything that touches user data.",
    suggested_fix: 'cursor.execute(\n    "SELECT * FROM users WHERE email = %s",\n    (email,),\n)',
    policy_citation: "devguard_engineering_policy.pdf · Page 3",
  },
}

const STEPS = [
  {
    title: "Index your policy",
    body: "Upload your engineering policy as a PDF. DevGuard splits it into chunks and embeds them, so every rule can be cited by page.",
    detail: "POST /api/policies/upload",
  },
  {
    title: "Paste a pull request",
    body: "Any public GitHub pull request works. Lock files, minified bundles and images are skipped so the model reads real code.",
    detail: "POST /api/reviews/start",
  },
  {
    title: "Two audits, side by side",
    body: "A security audit and a policy audit run as parallel branches of the graph, then merge into one deduplicated draft.",
    detail: "LangGraph fan-out, fan-in",
  },
  {
    title: "You make the call",
    body: "The run pauses before publishing. Approve the draft, edit it, or reject it. Your decision is saved to the audit history.",
    detail: "interrupt(), resumed by you",
  },
]

const STACK = [
  { name: "FastAPI", role: "API and server-sent events" },
  { name: "LangGraph", role: "Graph, parallel branches, human pause" },
  { name: "SQLite checkpoints", role: "Paused reviews survive restarts" },
  { name: "gpt-oss-120b on Groq", role: "Audits and the final draft" },
  { name: "Gemini embeddings", role: "Policy retrieval with page citations" },
  { name: "React 19", role: "This workbench" },
]

const START_COMMANDS = `uv run python -m backend.main
cd frontend && npm install && npm run dev`

function HeroDemo() {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { amount: 0.3 })
  const demo = useDemoRun(inView)

  return (
    <div ref={ref} className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_1px_2px_rgb(0_0_0/0.06),0_24px_48px_-24px_rgb(17_20_26/0.18)]">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border px-5 py-3">
        <span className="font-mono text-[0.8125rem]">acme/payments#214</span>
        <span className="text-xs text-muted-foreground">Example run, replaying real backend events</span>
      </div>
      <div className="grid gap-5 p-5 sm:p-6 [&>*]:min-w-0">
        <BranchGraph steps={demo.steps} notes={demo.notes} outcome={demo.outcome} />
        <EventLog entries={demo.log} title="Server-sent events" />
      </div>
    </div>
  )
}

function DecisionPreview() {
  return (
    <div className="grid gap-4 rounded-2xl border border-border bg-card p-6">
      <div className="grid gap-1">
        <span className="text-sm text-muted-foreground">Suggested verdict</span>
        <span className="text-2xl font-semibold tracking-tight text-diff-del">Request changes</span>
      </div>
      <p className="text-[0.9375rem] leading-relaxed">
        The PR commits a hardcoded secret and builds SQL with string formatting. Both should be fixed before merge.
      </p>
      <div className="flex flex-wrap gap-2 border-t border-border pt-4" aria-hidden="true">
        <span className="inline-flex h-10 items-center gap-2 rounded-md border border-destructive/40 px-4 text-sm font-medium text-destructive">
          <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={1.8} />
          Reject
        </span>
        <span className="inline-flex h-10 items-center gap-2 rounded-md border border-input px-4 text-sm font-medium">
          <HugeiconsIcon icon={PencilEdit02Icon} size={16} strokeWidth={1.8} />
          Edit draft
        </span>
        <span className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">
          <HugeiconsIcon icon={Tick02Icon} size={16} strokeWidth={2} />
          Approve and publish
        </span>
      </div>
    </div>
  )
}

export function LandingPage() {
  const [findingTab, setFindingTab] = useState<"security" | "policy">("security")

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <SiteHeader />

      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl gap-12 px-4 pt-16 pb-20 sm:px-6 md:pt-24">
          <div className="grid max-w-3xl gap-6">
            <h1 className="text-[clamp(2.5rem,6vw,4.25rem)] leading-[1.02] font-bold tracking-[-0.045em]">
              <TextReveal text="Catch the risky change before it merges." />
            </h1>
            <p className="max-w-[60ch] text-[1.0625rem] leading-relaxed text-muted-foreground">
              DevGuard reads a GitHub pull request, audits it for security issues and against your own engineering
              policy at the same time, and drafts a review. Nothing is saved until you approve, edit or reject it.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link to="/app">
                  Review a pull request
                  <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={2} data-icon="inline-end" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/docs/quickstart">Read the quickstart</Link>
              </Button>
            </div>
          </div>
          <HeroDemo />
        </section>

        {/* How it works */}
        <section id="how-it-works" aria-labelledby="how-heading" className="border-t border-border bg-surface">
          <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6">
            <div className="grid max-w-2xl gap-3">
              <h2 id="how-heading" className="text-3xl font-semibold tracking-tight">
                From pull request to signed-off review
              </h2>
              <p className="text-[0.9375rem] leading-relaxed text-muted-foreground">
                Four steps, and the last one is always yours.
              </p>
            </div>
            <ol className="grid gap-10 md:grid-cols-4 md:gap-6">
              {STEPS.map((step, index) => (
                <li key={step.title} className="grid content-start gap-3">
                  <div className="flex items-center gap-3">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                      {index + 1}
                    </span>
                    {index < STEPS.length - 1 && <span aria-hidden="true" className="hidden h-px flex-1 bg-border md:block" />}
                  </div>
                  <h3 className="text-base font-semibold">{step.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{step.body}</p>
                  <code className="font-mono text-xs text-foreground/80">{step.detail}</code>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Findings */}
        <section aria-labelledby="findings-heading" className="mx-auto grid max-w-6xl items-start gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
          <div className="grid gap-4 lg:sticky lg:top-24">
            <h2 id="findings-heading" className="text-3xl font-semibold tracking-tight">
              Findings you can act on, not a wall of text
            </h2>
            <p className="text-[0.9375rem] leading-relaxed text-muted-foreground">
              Every finding is pinned to a file and line, ranked by severity, and comes with a fix. Policy findings
              quote the page of your PDF they came from, so nobody has to take the model's word for it.
            </p>
            <SlidingTabs
              label="Example finding"
              options={[
                { value: "security", label: "Security finding" },
                { value: "policy", label: "Policy finding" },
              ]}
              value={findingTab}
              onChange={setFindingTab}
            />
          </div>
          <FindingItem finding={SAMPLE_FINDINGS[findingTab]} />
        </section>

        {/* Human in the loop */}
        <section aria-labelledby="control-heading" className="border-t border-border bg-surface">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-20 sm:px-6 lg:grid-cols-2">
            <DecisionPreview />
            <div className="grid gap-4">
              <h2 id="control-heading" className="text-3xl font-semibold tracking-tight">
                The model drafts. You decide.
              </h2>
              <p className="text-[0.9375rem] leading-relaxed text-muted-foreground">
                The graph stops right before publishing and waits. Approve the draft as it is, edit the verdict,
                summary or findings first, or reject it. The paused run is checkpointed in SQLite, so you can close
                the tab or restart the server and pick it up later.
              </p>
              <Link to="/docs/how-it-works" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                How the pause works
                <HugeiconsIcon icon={ArrowRight01Icon} size={14} strokeWidth={2} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        {/* Stack */}
        <section aria-labelledby="stack-heading" className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
          <div className="grid content-start gap-3">
            <h2 id="stack-heading" className="text-3xl font-semibold tracking-tight">
              Built on parts you can read
            </h2>
            <p className="text-[0.9375rem] leading-relaxed text-muted-foreground">
              No hidden service. The whole pipeline runs on your machine and talks to the model providers you
              configure.
            </p>
          </div>
          <dl className="grid gap-x-8 sm:grid-cols-2">
            {STACK.map((item) => (
              <div key={item.name} className="grid gap-1 border-t border-border py-4">
                <dt className="text-sm font-semibold">{item.name}</dt>
                <dd className="text-sm text-muted-foreground">{item.role}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* CTA */}
        <section aria-labelledby="cta-heading" className="border-t border-border bg-surface">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-20 sm:px-6 lg:grid-cols-2">
            <div className="grid gap-4">
              <h2 id="cta-heading" className="text-3xl font-semibold tracking-tight">
                Run your first review in two commands
              </h2>
              <p className="text-[0.9375rem] leading-relaxed text-muted-foreground">
                Start the backend, start the workbench, paste a pull request.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button asChild size="lg">
                  <Link to="/app">Open the workbench</Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link to="/docs/quickstart">Quickstart</Link>
                </Button>
              </div>
            </div>
            <CodeBlock code={START_COMMANDS} />
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
