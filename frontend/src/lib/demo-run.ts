import { useEffect, useState } from "react"
import type { NodeName } from "@/api/types"
import type { GraphOutcome } from "@/components/branch-graph"
import type { LogEntry } from "@/components/event-log"
import type { StepStatus } from "@/components/pipeline-progress"
import { prefersReducedMotion } from "@/lib/theme"

/**
 * A scripted example run for the landing page. It replays the same events the
 * backend streams (see backend/agent/nodes.py), so the animation matches reality.
 */

export interface DemoState {
  steps: Record<NodeName, StepStatus>
  notes: Partial<Record<NodeName, string>>
  outcome: GraphOutcome
  log: LogEntry[]
}

type Frame = {
  delay: number
  steps?: [NodeName, StepStatus, string?][]
  outcome?: GraphOutcome
  log: Omit<LogEntry, "at">[]
}

const FRAMES: Frame[] = [
  { delay: 400, log: [{ kind: "started", text: "thread rev-7c41e09a2b" }] },
  { delay: 500, steps: [["fetch_pr_diff", "running"]], log: [{ kind: "progress", text: "fetch_pr_diff started" }] },
  {
    // Fan-out: both audits start in the same step, so both branches draw together.
    delay: 900,
    steps: [
      ["fetch_pr_diff", "done", "18,342 characters"],
      ["security_audit", "running"],
      ["policy_rag_audit", "running"],
    ],
    log: [
      { kind: "progress", text: "fetch_pr_diff done chars=18342" },
      { kind: "progress", text: "security_audit started" },
      { kind: "progress", text: "policy_rag_audit started" },
    ],
  },
  { delay: 1300, steps: [["policy_rag_audit", "done", "2 findings"]], log: [{ kind: "progress", text: "policy_rag_audit done count=2" }] },
  { delay: 600, steps: [["security_audit", "done", "1 finding"]], log: [{ kind: "progress", text: "security_audit done count=1" }] },
  {
    delay: 350,
    steps: [["synthesize_review", "running", "Merging 3 findings"]],
    log: [{ kind: "progress", text: "synthesize_review started input_findings=3" }],
  },
  {
    delay: 1100,
    steps: [["synthesize_review", "done", "Request changes"]],
    log: [{ kind: "progress", text: "synthesize_review done verdict=REQUEST_CHANGES" }],
  },
  {
    delay: 350,
    steps: [["publish_review", "waiting", "Waiting for you"]],
    log: [{ kind: "awaiting_human", text: "draft ready, verdict REQUEST_CHANGES" }],
  },
  {
    delay: 1800,
    steps: [["publish_review", "done", "Approved"]],
    outcome: "published",
    log: [{ kind: "decision", text: "approve, saved_to_sqlite:rev-7c41e09a2b" }],
  },
]

const EMPTY_STEPS: Record<NodeName, StepStatus> = {
  fetch_pr_diff: "pending",
  security_audit: "pending",
  policy_rag_audit: "pending",
  synthesize_review: "pending",
  publish_review: "pending",
}

function applyFrame(state: DemoState, frame: Frame, at: number): DemoState {
  const next: DemoState = { ...state, log: [...state.log, ...frame.log.map((entry) => ({ ...entry, at }))] }
  for (const [node, status, note] of frame.steps ?? []) {
    next.steps = { ...next.steps, [node]: status }
    if (note) next.notes = { ...next.notes, [node]: note }
  }
  if (frame.outcome !== undefined) next.outcome = frame.outcome
  return next
}

const INITIAL: DemoState = { steps: EMPTY_STEPS, notes: {}, outcome: null, log: [] }

const FINAL: DemoState = FRAMES.reduce(
  (state, frame, index) => applyFrame(state, frame, FRAMES.slice(0, index + 1).reduce((sum, f) => sum + f.delay, 0)),
  INITIAL,
)

/** Plays the example run on a loop while `active` is true. Reduced motion shows the finished run. */
export function useDemoRun(active: boolean): DemoState {
  const [state, setState] = useState<DemoState>(() => (prefersReducedMotion() ? FINAL : INITIAL))

  useEffect(() => {
    if (!active || prefersReducedMotion()) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout>

    function play(index: number, elapsed: number) {
      if (cancelled) return
      if (index >= FRAMES.length) {
        timer = setTimeout(() => {
          setState(INITIAL)
          timer = setTimeout(() => play(0, 0), 600)
        }, 3200)
        return
      }
      const frame = FRAMES[index]
      timer = setTimeout(() => {
        setState((prev) => applyFrame(prev, frame, elapsed + frame.delay))
        play(index + 1, elapsed + frame.delay)
      }, frame.delay)
    }

    timer = setTimeout(() => {
      setState(INITIAL)
      play(0, 0)
    }, 0)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [active])

  return state
}
