import { useEffect, useReducer, useRef, useState } from "react"
import type { FormEvent } from "react"
import { ApiError } from "@/api/client"
import { streamReview } from "@/api/review-stream"
import type {
  NodeName,
  ProgressData,
  ResumeReviewResponse,
  ReviewDraft,
  ReviewStreamEvent,
} from "@/api/types"
import { HugeiconsIcon } from "@hugeicons/react"
import { ArrowUpRight01Icon, Tick02Icon } from "@hugeicons/core-free-icons"
import { DecisionGate } from "@/components/decision-gate"
import { BranchGraph } from "@/components/branch-graph"
import { EventLog, type LogEntry } from "@/components/event-log"
import type { StepStatus } from "@/components/pipeline-progress"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { plural, verdictLabel } from "@/lib/format"
import { findSamplePolicy, SAMPLE_POLICIES } from "@/lib/policies"

// ---------- State ----------
type Phase = "idle" | "running" | "awaiting_human" | "resolved" | "failed"

interface RunState {
  phase: Phase
  prUrl: string
  threadId: string | null
  steps: Record<NodeName, StepStatus>
  notes: Partial<Record<NodeName, string>>
  tokens: string
  draft: ReviewDraft | null
  error: string | null
  log: LogEntry[]
  tokenCount: number
  outcome: "published" | "rejected" | null
}

type RunAction =
  | { type: "start"; prUrl: string }
  | { type: "reset" }
  | { type: "fail"; message: string }
  | { type: "resolved"; response: ResumeReviewResponse; at: number }
  | { type: "event"; event: ReviewStreamEvent; at: number }

const initialState: RunState = {
  phase: "idle",
  prUrl: "",
  threadId: null,
  steps: {
    fetch_pr_diff: "pending",
    security_audit: "pending",
    policy_rag_audit: "pending",
    synthesize_review: "pending",
    publish_review: "pending",
  },
  notes: {},
  tokens: "",
  draft: null,
  error: null,
  log: [],
  tokenCount: 0,
  outcome: null,
}

function describeProgress(data: ProgressData): string | undefined {
  if (data.status === "awaiting_human") return "Waiting for you"
  if (data.status === "started") {
    return data.input_findings !== undefined ? `Merging ${plural(data.input_findings, "finding")}` : undefined
  }
  if (data.chars !== undefined) return `${data.chars.toLocaleString()} characters`
  if (data.count !== undefined) return plural(data.count, "finding")
  if (data.verdict) return verdictLabel(data.verdict)
  return undefined
}

function describeEvent(event: ReviewStreamEvent): string {
  switch (event.type) {
    case "started":
      return `thread ${event.thread_id}`
    case "progress": {
      const { node, status, ...extra } = event.data
      const details = Object.entries(extra)
        .map(([key, value]) => `${key}=${String(value)}`)
        .join(" ")
      return `${node} ${status}${details ? ` ${details}` : ""}`
    }
    case "token":
      return ""
    case "awaiting_human":
      return `draft ready, verdict ${event.draft?.verdict ?? "none"}`
    case "error":
      return event.detail
  }
}

function appendLog(state: RunState, event: ReviewStreamEvent, at: number): Pick<RunState, "log" | "tokenCount"> {
  if (event.type === "token") {
    const tokenCount = state.tokenCount + 1
    const entry: LogEntry = { at, kind: "token", text: `synthesize_review streaming, ${tokenCount} chunks` }
    const last = state.log.at(-1)
    const log = last?.kind === "token" ? [...state.log.slice(0, -1), { ...entry, at: last.at }] : [...state.log, entry]
    return { log, tokenCount }
  }
  return { log: [...state.log, { at, kind: event.type, text: describeEvent(event) }], tokenCount: state.tokenCount }
}

function applyEvent(state: RunState, event: ReviewStreamEvent): RunState {
  switch (event.type) {
    case "started":
      return { ...state, threadId: event.thread_id }
    case "progress": {
      const { node, status } = event.data
      const stepStatus: StepStatus =
        status === "done" ? "done" : status === "awaiting_human" ? "waiting" : "running"
      const note = describeProgress(event.data)
      const steps = { ...state.steps, [node]: stepStatus }
      // The graph fans out the moment the diff is fetched: both audits are scheduled in the
      // same step and run in parallel, so draw both branches together instead of waiting for
      // each "started" event to arrive.
      if (node === "fetch_pr_diff" && status === "done") {
        if (steps.security_audit === "pending") steps.security_audit = "running"
        if (steps.policy_rag_audit === "pending") steps.policy_rag_audit = "running"
      }
      return {
        ...state,
        steps,
        notes: note ? { ...state.notes, [node]: note } : state.notes,
      }
    }
    case "token":
      return { ...state, tokens: state.tokens + event.content }
    case "awaiting_human":
      if (!event.draft) {
        return { ...state, phase: "failed", error: "The review finished without a draft. Run it again." }
      }
      return {
        ...state,
        phase: "awaiting_human",
        threadId: event.thread_id,
        draft: event.draft,
        steps: { ...state.steps, publish_review: "waiting" },
        notes: { ...state.notes, publish_review: "Waiting for you" },
      }
    case "error":
      return { ...state, phase: "failed", error: event.detail }
  }
}

function reducer(state: RunState, action: RunAction): RunState {
  switch (action.type) {
    case "start":
      return { ...initialState, phase: "running", prUrl: action.prUrl }
    case "reset":
      return initialState
    case "fail":
      return { ...state, phase: "failed", error: action.message }
    case "resolved":
      return {
        ...state,
        phase: "resolved",
        outcome: action.response.human_decision === "reject" ? "rejected" : "published",
        log: [...state.log, { at: action.at, kind: "decision", text: `${action.response.human_decision}, ${action.response.published_result}` }],
        draft: action.response.draft,
        steps: { ...state.steps, publish_review: "done" },
        notes: {
          ...state.notes,
          publish_review: action.response.human_decision === "reject" ? "Rejected" : "Published",
        },
      }
    case "event":
      return { ...applyEvent(state, action.event), ...appendLog(state, action.event, action.at) }
  }
}

const SAMPLE_PRS = [
  { label: "Buggy sample, PR #1", url: "https://github.com/usmanrangrez/DevGuard/pull/1" },
  { label: "Clean sample, PR #2", url: "https://github.com/usmanrangrez/DevGuard/pull/2" },
]

// ---------- Flow steps ----------
type FlowState = "done" | "current" | "upcoming"

function flowStates(phase: Phase): [FlowState, FlowState, FlowState] {
  switch (phase) {
    case "idle":
    case "running":
    case "failed":
      return ["done", "current", "upcoming"]
    case "awaiting_human":
      return ["done", "done", "current"]
    case "resolved":
      return ["done", "done", "done"]
  }
}

const FLOW_LABELS = ["Choose a policy", "Run the audit", "Make your decision"]

function FlowSteps({ phase }: { phase: Phase }) {
  const states = flowStates(phase)
  return (
    <ol aria-label="Review steps" className="flex items-center gap-3 text-sm">
      {FLOW_LABELS.map((label, index) => {
        const state = states[index]
        return (
          <li
            key={label}
            aria-current={state === "current" ? "step" : undefined}
            className="flex min-w-0 items-center gap-2 [&:not(:last-child)]:flex-1"
          >
            <span
              className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold ${
                state === "done"
                  ? "bg-primary text-primary-foreground"
                  : state === "current"
                    ? "border-2 border-primary text-primary"
                    : "border border-input text-muted-foreground"
              }`}
            >
              {state === "done" ? (
                <HugeiconsIcon icon={Tick02Icon} size={14} strokeWidth={2.5} aria-hidden="true" />
              ) : (
                index + 1
              )}
            </span>
            <span
              className={`truncate ${state === "upcoming" ? "text-muted-foreground" : "font-medium"} ${
                state === "current" ? "" : "max-sm:sr-only"
              }`}
            >
              {label}
            </span>
            {index < FLOW_LABELS.length - 1 && <span aria-hidden="true" className="h-px min-w-4 flex-1 bg-border" />}
          </li>
        )
      })}
    </ol>
  )
}

// ---------- Component ----------
export interface ActivePolicy {
  id: string
  filename?: string
  chunks?: number
}

interface ReviewRunnerProps {
  policy: ActivePolicy
  /** Opens the policy upload dialog. */
  onChangePolicy: () => void
  /** Switches to an already-indexed policy by ID. */
  onSelectPolicy: (policyId: string) => void
  /** Called after a decision is saved, so the history can refresh. */
  onReviewResolved: () => void
}

export function ReviewRunner({ policy, onChangePolicy, onSelectPolicy, onReviewResolved }: ReviewRunnerProps) {
  const [state, dispatch] = useReducer(reducer, initialState)
  const [prUrl, setPrUrl] = useState("")
  const abortRef = useRef<AbortController | null>(null)
  const startedAtRef = useRef(0)
  const prInputRef = useRef<HTMLInputElement>(null)
  const isRunning = state.phase === "running"
  const locked = isRunning || state.phase === "awaiting_human"

  // Stop reading the stream if this component disappears mid-review.
  useEffect(() => () => abortRef.current?.abort(), [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const targetUrl = prUrl.trim()

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    startedAtRef.current = performance.now()
    dispatch({ type: "start", prUrl: targetUrl })

    let finished = false
    try {
      await streamReview(
        { pr_url: targetUrl, policy_id: policy.id },
        (streamEvent) => {
          if (streamEvent.type === "awaiting_human" || streamEvent.type === "error") finished = true
          dispatch({ type: "event", event: streamEvent, at: performance.now() - startedAtRef.current })
        },
        controller.signal,
      )
      if (!finished && !controller.signal.aborted) {
        dispatch({ type: "fail", message: "The review stream ended early. Try again." })
      }
    } catch (err) {
      if (controller.signal.aborted) return
      const message =
        err instanceof ApiError ? err.detail : "Lost connection to the backend. Check that it's running."
      dispatch({ type: "fail", message })
    }
  }

  function handleCancel() {
    abortRef.current?.abort()
    dispatch({ type: "reset" })
  }

  function handleStartOver() {
    dispatch({ type: "reset" })
    setPrUrl("")
    prInputRef.current?.focus()
  }

  function handleResolved(response: ResumeReviewResponse) {
    dispatch({ type: "resolved", response, at: performance.now() - startedAtRef.current })
    onReviewResolved()
  }

  return (
    <>
      <header className="grid gap-6">
        <div className="grid gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Review a pull request</h1>
          <p className="max-w-[65ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
            DevGuard checks the diff for security issues and policy violations at the same time, then drafts a
            review. Nothing is saved until you approve, edit or reject it.
          </p>
        </div>
        <FlowSteps phase={state.phase} />
      </header>

      <form onSubmit={handleSubmit} className="grid gap-5 rounded-xl border border-border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-5">
          <div className="grid min-w-0 gap-1.5">
            <Label htmlFor="policy_select">Policy</Label>
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
              <select
                id="policy_select"
                value={policy.id}
                onChange={(event) => onSelectPolicy(event.target.value)}
                disabled={locked}
                className="h-9 cursor-pointer rounded-md border border-input bg-background px-3 font-mono text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/35 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {!findSamplePolicy(policy.id) && <option value={policy.id}>{policy.id}</option>}
                {SAMPLE_POLICIES.map((sample) => (
                  <option key={sample.id} value={sample.id}>
                    {sample.id}
                  </option>
                ))}
              </select>
              {findSamplePolicy(policy.id) && (
                <a
                  href={findSamplePolicy(policy.id)!.pdf}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                >
                  View PDF
                  <HugeiconsIcon icon={ArrowUpRight01Icon} size={14} strokeWidth={2} aria-hidden="true" />
                </a>
              )}
              {policy.chunks !== undefined && (
                <span className="text-sm text-muted-foreground">
                  {plural(policy.chunks, "chunk")} from {policy.filename}
                </span>
              )}
            </div>
          </div>
          <Button type="button" variant="outline" onClick={onChangePolicy} disabled={locked}>
            Upload a policy
          </Button>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="pr_url">Pull request URL</Label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              ref={prInputRef}
              id="pr_url"
              name="pr_url"
              type="url"
              required
              value={prUrl}
              onChange={(event) => setPrUrl(event.target.value)}
              readOnly={locked}
              placeholder="https://github.com/owner/repo/pull/1"
              className="h-10 font-mono"
            />
            {/* Distinct keys force a fresh <button>. Reusing one DOM node would flip
                Cancel into type="submit" mid-click and restart the review. */}
            {isRunning ? (
              <Button key="cancel" type="button" variant="outline" size="lg" onClick={handleCancel}>
                Cancel
              </Button>
            ) : (
              <Button key="submit" type="submit" size="lg" disabled={locked} className="sm:min-w-36">
                Start review
              </Button>
            )}
          </div>
          {state.phase === "idle" && (
            <div className="flex flex-wrap items-center gap-2 pt-1 text-sm text-muted-foreground">
              <span>Or try a sample:</span>
              {SAMPLE_PRS.map((sample) => (
                <Button
                  key={sample.url}
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setPrUrl(sample.url)}
                >
                  {sample.label}
                </Button>
              ))}
            </div>
          )}
        </div>
      </form>

      {state.phase !== "idle" && (
        <section aria-labelledby="pipeline-heading" className="grid min-w-0 gap-4 [&>*]:min-w-0">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="pipeline-heading" className="text-lg font-semibold">
              Audit progress
            </h2>
            <span className="text-sm text-muted-foreground">Each branch draws as its step starts</span>
          </div>
          <div className="min-w-0 rounded-xl border border-border bg-card p-4 sm:p-6">
            <BranchGraph steps={state.steps} notes={state.notes} outcome={state.outcome} />
          </div>
          <EventLog entries={state.log} />
        </section>
      )}

      {isRunning && state.tokens && (
        <div className="grid gap-2">
          <h3 className="text-sm font-medium text-muted-foreground">Draft being written</h3>
          <pre className="max-h-40 overflow-auto rounded-lg border border-border bg-shell p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words text-muted-foreground">
            {state.tokens}
          </pre>
        </div>
      )}

      {state.phase === "failed" && state.error && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-destructive/40 bg-diff-del-bg px-4 py-3">
          <p className="min-w-0 flex-1 text-sm text-destructive">{state.error}</p>
          <Button type="button" variant="outline" onClick={handleStartOver}>
            Start over
          </Button>
        </div>
      )}

      {(state.phase === "awaiting_human" || state.phase === "resolved") && state.draft && state.threadId && (
        <DecisionGate
          key={state.threadId}
          threadId={state.threadId}
          prUrl={state.prUrl}
          draft={state.draft}
          onResolved={handleResolved}
          onStartOver={handleStartOver}
        />
      )}

      {!isRunning && state.tokens && (
        <details className="text-sm text-muted-foreground">
          <summary className="cursor-pointer select-none">Raw model output</summary>
          <pre className="mt-2 max-h-64 overflow-auto rounded-lg border border-border bg-shell p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words">
            {state.tokens}
          </pre>
        </details>
      )}
    </>
  )
}
