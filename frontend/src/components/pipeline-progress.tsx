import { Fragment } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { ArrowRight01Icon } from "@hugeicons/core-free-icons"
import type { NodeName } from "@/api/types"

export type StepStatus = "pending" | "running" | "waiting" | "done"

interface PipelineProgressProps {
  steps: Record<NodeName, StepStatus>
  notes: Partial<Record<NodeName, string>>
}

const LABEL: Record<NodeName, string> = {
  fetch_pr_diff: "Fetch diff",
  security_audit: "Security audit",
  policy_rag_audit: "Policy audit",
  synthesize_review: "Write draft",
  publish_review: "Your decision",
}

const STATUS_TEXT: Record<StepStatus, string> = {
  pending: "Queued",
  running: "Running",
  waiting: "Waiting for you",
  done: "Done",
}

const DOT: Record<StepStatus, string> = {
  pending: "border border-muted-foreground/50 bg-transparent",
  running: "animate-pulse bg-primary",
  waiting: "bg-sev-medium",
  done: "bg-diff-add",
}

// Mirrors backend/agent/graph.py: fetch → (security ‖ policy) → synthesize → publish.
const COLUMNS: NodeName[][] = [
  ["fetch_pr_diff"],
  ["security_audit", "policy_rag_audit"],
  ["synthesize_review"],
  ["publish_review"],
]

function StepNode({ node, status, note }: { node: NodeName; status: StepStatus; note?: string }) {
  return (
    <li
      className={`flex min-w-0 items-start gap-2 rounded-lg border bg-surface px-3 py-2.5 transition-colors ${
        status === "running" ? "border-primary bg-primary/8" : status === "waiting" ? "border-sev-medium/50" : "border-border"
      }`}
    >
      <span aria-hidden="true" className={`mt-1.5 size-2.5 shrink-0 rounded-full ${DOT[status]}`} />
      <span className="grid min-w-0">
        <span className={`text-sm font-medium ${status === "pending" ? "text-muted-foreground" : ""}`}>
          {LABEL[node]}
        </span>
        <span className="truncate text-xs text-muted-foreground tabular-nums">
          {note ?? STATUS_TEXT[status]}
        </span>
      </span>
    </li>
  )
}

export function PipelineProgress({ steps, notes }: PipelineProgressProps) {
  return (
    <div
      role="group"
      aria-label="Review pipeline"
      className="grid gap-2 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] md:items-center"
    >
      {COLUMNS.map((column, columnIndex) => (
        <Fragment key={column.join("+")}>
          {columnIndex > 0 && (
            <HugeiconsIcon
              icon={ArrowRight01Icon}
              size={16}
              strokeWidth={1.8}
              className="hidden text-muted-foreground md:block"
              aria-hidden="true"
            />
          )}
          <ol
            className="grid gap-1.5"
            aria-label={column.length > 1 ? "Runs in parallel" : undefined}
          >
            {column.map((node) => (
              <StepNode key={node} node={node} status={steps[node]} note={notes[node]} />
            ))}
          </ol>
        </Fragment>
      ))}
    </div>
  )
}
