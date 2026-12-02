import { useEffect, useId, useRef, useState } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Cancel01Icon,
  CheckmarkCircle02Icon,
  PencilEdit02Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons"
import { ApiError, resumeReview } from "@/api/client"
import type { Finding, HumanAction, ResumeReviewRequest, ResumeReviewResponse, ReviewDraft, Verdict } from "@/api/types"
import { FindingEditor } from "@/components/finding-editor"
import { FindingItem } from "@/components/finding-item"
import { DecisionBadge } from "@/components/review-badges"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { plural, prLabel, verdictLabel } from "@/lib/format"

type Submission =
  | { kind: "idle" }
  | { kind: "submitting"; action: HumanAction }
  | { kind: "error"; message: string }
  | { kind: "done"; response: ResumeReviewResponse }

interface DecisionGateProps {
  threadId: string
  prUrl: string
  draft: ReviewDraft
  /** Called once the backend has recorded the decision. */
  onResolved: (response: ResumeReviewResponse) => void
  /** Clears the runner so another PR can be reviewed. */
  onStartOver: () => void
}

const VERDICTS: Verdict[] = ["REQUEST_CHANGES", "COMMENT", "APPROVE"]

/** Same rule the backend's draft step uses (backend/agent/nodes.py). */
function expectedVerdict(findings: Finding[]): Verdict {
  if (findings.some((finding) => finding.severity === "HIGH")) return "REQUEST_CHANGES"
  return findings.length > 0 ? "COMMENT" : "APPROVE"
}

function severityBreakdown(draft: ReviewDraft): string {
  const counts = { HIGH: 0, MEDIUM: 0, LOW: 0 }
  for (const finding of draft.findings) counts[finding.severity] += 1
  const parts = [
    counts.HIGH && `${counts.HIGH} high`,
    counts.MEDIUM && `${counts.MEDIUM} medium`,
    counts.LOW && `${counts.LOW} low`,
  ].filter(Boolean)
  return parts.join(", ")
}

export function DecisionGate({ threadId, prUrl, draft, onResolved, onStartOver }: DecisionGateProps) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  const verdictId = useId()
  const summaryId = useId()

  const [editing, setEditing] = useState(false)
  const [confirmReject, setConfirmReject] = useState(false)
  const [verdict, setVerdict] = useState<Verdict>(draft.verdict)
  const [summary, setSummary] = useState(draft.summary)
  const [removed, setRemoved] = useState<boolean[]>(() => draft.findings.map(() => false))
  const [findings, setFindings] = useState<Finding[]>(draft.findings)
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [submission, setSubmission] = useState<Submission>({ kind: "idle" })

  // Move keyboard and screen-reader focus to the gate when it appears.
  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  const busy = submission.kind === "submitting"
  const done = submission.kind === "done" ? submission.response : null
  const shownDraft = done ? done.draft : draft

  async function submit(action: HumanAction) {
    let body: ResumeReviewRequest = { action }
    if (action === "edit") {
      const trimmed = summary.trim()
      if (editingIndex !== null) {
        setSubmission({ kind: "error", message: "Save or cancel the finding you're editing first." })
        return
      }
      if (!trimmed) {
        setSubmission({ kind: "error", message: "Write a summary before publishing the edited draft." })
        return
      }
      body = {
        action,
        edited_draft: {
          verdict,
          summary: trimmed,
          findings: findings.filter((_, index) => !removed[index]),
        },
      }
    }

    setSubmission({ kind: "submitting", action })
    try {
      const response = await resumeReview(threadId, body)
      setSubmission({ kind: "done", response })
      setEditing(false)
      setConfirmReject(false)
      onResolved(response)
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.status === 409
            ? "This review was already decided. Check the audit history."
            : err.detail
          : "Couldn't reach the backend. Check that it's running, then try again."
      setSubmission({ kind: "error", message })
    }
  }

  function cancelEdit() {
    setEditing(false)
    setVerdict(draft.verdict)
    setSummary(draft.summary)
    setRemoved(draft.findings.map(() => false))
    setFindings(draft.findings)
    setEditingIndex(null)
    if (submission.kind === "error") setSubmission({ kind: "idle" })
  }

  const keptCount = removed.filter((isRemoved) => !isRemoved).length
  const keptFindings = findings.filter((_, index) => !removed[index])
  const recommended = expectedVerdict(keptFindings)
  const verdictMismatch = editing && verdict !== recommended
  const listFindings = editing ? findings : shownDraft.findings
  const shownVerdict = editing ? verdict : shownDraft.verdict
  const verdictColor =
    shownVerdict === "APPROVE"
      ? "text-diff-add"
      : shownVerdict === "REQUEST_CHANGES"
        ? "text-diff-del"
        : "text-sev-medium"

  return (
    <section aria-labelledby={`${verdictId}-heading`} className="grid gap-5">
      <div className="grid gap-5 rounded-xl border border-border bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="grid gap-1">
            <h2
              id={`${verdictId}-heading`}
              ref={headingRef}
              tabIndex={-1}
              className="text-xl font-semibold tracking-tight outline-none"
            >
              {done ? "Decision recorded" : editing ? "Edit the draft" : "Your decision"}
            </h2>
            <p className="text-sm text-muted-foreground">
              <span className="font-mono text-foreground">{prLabel(prUrl)}</span> in thread{" "}
              <span className="font-mono">{threadId}</span>
            </p>
          </div>
          {done && <DecisionBadge decision={done.human_decision} />}
        </div>

        {editing ? (
          <div className="grid gap-4 sm:grid-cols-[13rem_minmax(0,1fr)]">
            <div className="grid content-start gap-2">
              <Label htmlFor={verdictId}>Verdict</Label>
              <select
                id={verdictId}
                value={verdict}
                onChange={(event) => setVerdict(event.target.value as Verdict)}
                className="h-9 cursor-pointer rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/35"
              >
                {VERDICTS.map((value) => (
                  <option key={value} value={value}>
                    {verdictLabel(value)}
                  </option>
                ))}
              </select>
              {verdictMismatch && (
                <div className="grid gap-2 rounded-md border border-sev-medium/40 bg-sev-medium-bg px-3 py-2 text-xs leading-relaxed">
                  <p>
                    {verdict === "APPROVE" && keptFindings.some((f) => f.severity === "HIGH")
                      ? "You're approving with high-severity findings still in the draft."
                      : "The findings you kept usually mean a different verdict."}{" "}
                    DevGuard would choose <strong>{verdictLabel(recommended)}</strong>.
                  </p>
                  <div>
                    <Button type="button" variant="outline" size="sm" onClick={() => setVerdict(recommended)}>
                      Use {verdictLabel(recommended)}
                    </Button>
                  </div>
                </div>
              )}
            </div>
            <div className="grid gap-2">
              <Label htmlFor={summaryId}>Summary</Label>
              <Textarea
                id={summaryId}
                value={summary}
                onChange={(event) => setSummary(event.target.value)}
                aria-invalid={submission.kind === "error" && !summary.trim() ? true : undefined}
              />
            </div>
          </div>
        ) : (
          <div className="grid gap-2">
            <p className="text-sm text-muted-foreground">{done ? "Published verdict" : "Suggested verdict"}</p>
            <p className={`text-2xl font-semibold tracking-tight ${verdictColor}`}>{verdictLabel(shownVerdict)}</p>
            <p className="max-w-[70ch] text-[0.9375rem] leading-relaxed">{shownDraft.summary}</p>
          </div>
        )}

        {done && (
          <div
            role="status"
            className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-background px-4 py-3 text-sm"
          >
            <HugeiconsIcon
              icon={done.human_decision === "reject" ? Cancel01Icon : CheckmarkCircle02Icon}
              size={18}
              strokeWidth={1.8}
              className={done.human_decision === "reject" ? "text-muted-foreground" : "text-diff-add"}
              aria-hidden="true"
            />
            <p className="min-w-0 flex-1">
              {done.human_decision === "reject"
                ? "Draft rejected. Nothing was published; the rejection is saved in the audit history."
                : "Review published and saved to the audit history."}
            </p>
            <Button type="button" variant="outline" onClick={onStartOver}>
              Review another pull request
            </Button>
          </div>
        )}
      </div>

      <div className="grid gap-3">
        <h3 className="text-base font-semibold">
          {shownDraft.findings.length === 0
            ? "No findings. The pull request passed both audits."
            : editing
              ? `${plural(keptCount, "finding")} kept of ${draft.findings.length}`
              : `${plural(shownDraft.findings.length, "finding")}`}
          {!editing && shownDraft.findings.length > 0 && (
            <span className="ml-2 text-sm font-normal text-muted-foreground">{severityBreakdown(shownDraft)}</span>
          )}
        </h3>
        <ul className="grid gap-3">
          {listFindings.map((finding, index) => (
            <li key={`${finding.file_path}-${index}`}>
              {editing && editingIndex === index ? (
                <FindingEditor
                  finding={finding}
                  onCancel={() => setEditingIndex(null)}
                  onSave={(updated) => {
                    setFindings((prev) => prev.map((item, i) => (i === index ? updated : item)))
                    setEditingIndex(null)
                  }}
                />
              ) : (
                <FindingItem
                  finding={finding}
                  removed={editing ? removed[index] : false}
                  onEdit={editing && editingIndex === null ? () => setEditingIndex(index) : undefined}
                  onToggleRemoved={
                    editing && editingIndex === null
                      ? () => setRemoved((prev) => prev.map((value, i) => (i === index ? !value : value)))
                      : undefined
                  }
                />
              )}
            </li>
          ))}
        </ul>
      </div>

      {submission.kind === "error" && (
        <p role="alert" className="text-sm text-destructive">
          {submission.message}
        </p>
      )}

      {!done && (
        <div className="sticky bottom-0 z-10 -mx-5 flex flex-wrap items-center justify-end gap-2 border-t border-border bg-background px-5 py-4 sm:-mx-8 sm:px-8 lg:-mx-12 lg:px-12">
          {editing ? (
            <>
              <Button type="button" variant="ghost" size="lg" onClick={cancelEdit} disabled={busy}>
                Discard edits
              </Button>
              <Button type="button" size="lg" onClick={() => submit("edit")} disabled={busy}>
                <HugeiconsIcon icon={Tick02Icon} size={16} strokeWidth={2} data-icon="inline-start" />
                {busy ? "Publishing…" : verdictMismatch ? "Publish anyway" : "Publish edited draft"}
              </Button>
            </>
          ) : confirmReject ? (
            <>
              <p className="mr-auto text-sm text-muted-foreground">
                Reject this draft? It won't be published, and this can't be undone.
              </p>
              <Button type="button" variant="ghost" size="lg" onClick={() => setConfirmReject(false)} disabled={busy}>
                Keep reviewing
              </Button>
              <Button type="button" variant="destructive" size="lg" onClick={() => submit("reject")} disabled={busy}>
                {busy ? "Rejecting…" : "Reject draft"}
              </Button>
            </>
          ) : (
            <>
              <Button type="button" variant="destructive" size="lg" onClick={() => setConfirmReject(true)} disabled={busy}>
                <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={1.8} data-icon="inline-start" />
                Reject
              </Button>
              <Button type="button" variant="outline" size="lg" onClick={() => setEditing(true)} disabled={busy}>
                <HugeiconsIcon icon={PencilEdit02Icon} size={16} strokeWidth={1.8} data-icon="inline-start" />
                Edit draft
              </Button>
              <Button type="button" size="lg" onClick={() => submit("approve")} disabled={busy}>
                <HugeiconsIcon icon={Tick02Icon} size={16} strokeWidth={2} data-icon="inline-start" />
                {busy ? "Publishing…" : "Approve and publish"}
              </Button>
            </>
          )}
        </div>
      )}
    </section>
  )
}
