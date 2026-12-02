import { useEffect, useState } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { LinkSquare02Icon } from "@hugeicons/core-free-icons"
import { ApiError, getReview } from "@/api/client"
import type { ReviewRecord } from "@/api/types"
import { FindingItem } from "@/components/finding-item"
import { DecisionBadge, VerdictBadge } from "@/components/review-badges"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { fullDate, plural, prLabel } from "@/lib/format"

type DetailState =
  | { kind: "loading" }
  | { kind: "ready"; record: ReviewRecord }
  | { kind: "error"; message: string }

interface ReviewDetailSheetProps {
  /** Thread to show; `null` closes the sheet. */
  threadId: string | null
  onClose: () => void
}

export function ReviewDetailSheet({ threadId, onClose }: ReviewDetailSheetProps) {
  return (
    <Sheet open={threadId !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent>
        {threadId && <ReviewDetail key={threadId} threadId={threadId} />}
      </SheetContent>
    </Sheet>
  )
}

function ReviewDetail({ threadId }: { threadId: string }) {
  const [state, setState] = useState<DetailState>({ kind: "loading" })

  useEffect(() => {
    const controller = new AbortController()
    getReview(threadId, controller.signal)
      .then((record) => setState({ kind: "ready", record }))
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        const message =
          err instanceof ApiError && err.status === 404
            ? "This review isn't in the audit history any more."
            : "Couldn't load this review. Check that the backend is running."
        setState({ kind: "error", message })
      })
    return () => controller.abort()
  }, [threadId])

  if (state.kind !== "ready") {
    return (
      <>
        <SheetHeader>
          <SheetTitle>Review</SheetTitle>
          <SheetDescription className="font-mono">{threadId}</SheetDescription>
        </SheetHeader>
        <p
          role={state.kind === "error" ? "alert" : "status"}
          className={`px-5 py-4 text-sm ${state.kind === "error" ? "text-destructive" : "text-muted-foreground"}`}
        >
          {state.kind === "error" ? state.message : "Loading review…"}
        </p>
      </>
    )
  }

  const { record } = state
  const { draft } = record

  return (
    <>
      <SheetHeader>
        <SheetTitle className="font-mono">{prLabel(record.pr_url)}</SheetTitle>
        <SheetDescription>
          {fullDate(record.created_at)}, checked against <span className="font-mono">{record.policy_id}</span>
        </SheetDescription>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <VerdictBadge verdict={record.verdict} />
          <DecisionBadge decision={record.human_decision} />
          <a
            href={record.pr_url}
            target="_blank"
            rel="noreferrer"
            className="ml-auto inline-flex items-center gap-1 text-sm text-primary hover:underline"
          >
            View pull request on GitHub
            <HugeiconsIcon icon={LinkSquare02Icon} size={14} strokeWidth={1.8} aria-hidden="true" />
          </a>
        </div>
      </SheetHeader>

      <div className="grid flex-1 content-start gap-4 overflow-y-auto px-5 py-5">
        <p className="text-[0.9375rem] leading-relaxed">{draft.summary}</p>
        <h3 className="text-sm font-semibold">
          {draft.findings.length === 0 ? "No findings" : plural(draft.findings.length, "finding")}
        </h3>
        <ul className="grid gap-3">
          {draft.findings.map((finding, index) => (
            <li key={`${finding.file_path}-${finding.title}-${index}`}>
              <FindingItem finding={finding} />
            </li>
          ))}
        </ul>
        <p className="font-mono text-xs text-muted-foreground">{record.thread_id}</p>
      </div>
    </>
  )
}
