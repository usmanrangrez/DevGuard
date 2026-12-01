import { useEffect, useRef } from "react"

export interface LogEntry {
  /** Milliseconds since the run started. */
  at: number
  kind: "started" | "progress" | "token" | "awaiting_human" | "error" | "decision"
  text: string
}

const KIND_CLASS: Record<LogEntry["kind"], string> = {
  started: "text-primary",
  progress: "text-foreground",
  token: "text-muted-foreground",
  awaiting_human: "text-sev-medium",
  error: "text-destructive",
  decision: "text-diff-add",
}

function stamp(ms: number) {
  return `${(ms / 1000).toFixed(1).padStart(5, " ")}s`
}

/** The raw server-sent events, as they arrive. */
export function EventLog({ entries, title = "Event stream" }: { entries: LogEntry[]; title?: string }) {
  const listRef = useRef<HTMLOListElement>(null)

  useEffect(() => {
    const list = listRef.current
    if (list) list.scrollTop = list.scrollHeight
  }, [entries.length])

  return (
    <div className="min-w-0 overflow-hidden rounded-lg border border-border bg-shell">
      <div className="flex items-center justify-between border-b border-border px-4 py-2">
        <span className="text-xs font-medium text-muted-foreground">{title}</span>
        <span className="font-mono text-xs text-muted-foreground tabular-nums">{entries.length} events</span>
      </div>
      <ol ref={listRef} className="max-h-52 overflow-y-auto px-4 py-3 font-mono text-xs leading-relaxed">
        {entries.length === 0 && <li className="text-muted-foreground">Waiting for the first event…</li>}
        {entries.map((entry, index) => (
          <li key={index} className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-x-2 sm:grid-cols-[3.5rem_7.5rem_minmax(0,1fr)]">
            <span className="text-muted-foreground tabular-nums">{stamp(entry.at)}</span>
            <span className={KIND_CLASS[entry.kind]}>{entry.kind}</span>
            <span className="col-start-2 break-words text-foreground/90 sm:col-start-auto">{entry.text}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}
