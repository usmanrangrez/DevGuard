import { useEffect, useState } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { Refresh01Icon } from "@hugeicons/core-free-icons"
import { listReviews } from "@/api/client"
import type { ReviewRecord } from "@/api/types"
import { DecisionBadge, VerdictBadge } from "@/components/review-badges"
import { Button } from "@/components/ui/button"
import { fullDate, prLabel, timeAgo } from "@/lib/format"

type HistoryState =
  | { kind: "loading" }
  | { kind: "ready"; records: ReviewRecord[] }
  | { kind: "error" }

interface ReviewHistoryProps {
  selectedId: string | null
  onSelect: (threadId: string) => void
}

/** Remount with a new `key` to force a reload (App does this after each decision). */
export function ReviewHistory({ selectedId, onSelect }: ReviewHistoryProps) {
  const [state, setState] = useState<HistoryState>({ kind: "loading" })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    listReviews(controller.signal)
      .then((records) => setState({ kind: "ready", records }))
      .catch(() => {
        if (!controller.signal.aborted) setState({ kind: "error" })
      })
    return () => controller.abort()
  }, [attempt])

  function reload() {
    setState({ kind: "loading" })
    setAttempt((n) => n + 1)
  }

  return (
    <section aria-labelledby="history-heading" className="grid gap-2">
      <div className="flex items-center justify-between gap-2">
        <h2 id="history-heading" className="px-2 text-sm font-semibold">
          Audit history
        </h2>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={reload}
          aria-label="Reload audit history"
          disabled={state.kind === "loading"}
        >
          <HugeiconsIcon icon={Refresh01Icon} size={14} strokeWidth={1.8} />
        </Button>
      </div>

      {state.kind === "loading" && (
        <p role="status" className="px-2 text-sm text-muted-foreground">
          Loading reviews…
        </p>
      )}

      {state.kind === "error" && (
        <div role="alert" className="grid gap-2 px-2 text-sm">
          <p className="text-destructive">Couldn't load the audit history.</p>
          <div>
            <Button type="button" variant="outline" size="sm" onClick={reload}>
              Try again
            </Button>
          </div>
        </div>
      )}

      {state.kind === "ready" && state.records.length === 0 && (
        <p className="px-2 text-sm text-muted-foreground">
          Finished reviews show up here, whether you approved, edited or rejected them.
        </p>
      )}

      {state.kind === "ready" && state.records.length > 0 && (
        <ul className="grid gap-1">
          {state.records.map((record) => {
            const selected = record.thread_id === selectedId
            return (
              <li key={record.thread_id}>
                <button
                  type="button"
                  onClick={() => onSelect(record.thread_id)}
                  aria-current={selected ? "true" : undefined}
                  className={`grid w-full cursor-pointer gap-1.5 rounded-lg px-2 py-2 text-left transition-colors outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring/35 ${
                    selected ? "bg-sidebar-accent" : ""
                  }`}
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="min-w-0 truncate font-mono text-[0.8125rem]" title={prLabel(record.pr_url)}>
                      {prLabel(record.pr_url)}
                    </span>
                    <time
                      dateTime={record.created_at}
                      title={fullDate(record.created_at)}
                      className="shrink-0 text-xs text-muted-foreground tabular-nums"
                    >
                      {timeAgo(record.created_at)}
                    </time>
                  </span>
                  <span className="flex flex-wrap gap-1">
                    <VerdictBadge verdict={record.verdict} />
                    <DecisionBadge decision={record.human_decision} />
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
