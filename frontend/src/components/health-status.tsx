import { useEffect, useState } from "react"
import { getHealth } from "@/api/client"
import type { HealthResponse } from "@/api/types"

type HealthState =
  | { kind: "loading" }
  | { kind: "online"; data: HealthResponse }
  | { kind: "offline"; message: string }

/** Backend reachability: checked on load, every minute while visible, and when the tab regains focus. */
export function HealthStatus() {
  const [health, setHealth] = useState<HealthState>({ kind: "loading" })

  useEffect(() => {
    let controller = new AbortController()

    function check() {
      controller.abort()
      controller = new AbortController()
      const { signal } = controller
      getHealth(signal)
        .then((data) => setHealth({ kind: "online", data }))
        .catch((err: unknown) => {
          if (signal.aborted) return
          const message = err instanceof Error ? err.message : "Unknown error"
          setHealth({ kind: "offline", message })
        })
    }

    // Check now, then every minute while the tab is visible, and again when the visitor returns.
    check()
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") check()
    }, 60_000)
    const onVisible = () => {
      if (document.visibilityState === "visible") check()
    }
    document.addEventListener("visibilitychange", onVisible)

    return () => {
      clearInterval(timer)
      document.removeEventListener("visibilitychange", onVisible)
      controller.abort()
    }
  }, [])

  return (
    <p role="status" className="flex min-w-0 items-start gap-2 text-xs text-muted-foreground">
      <span
        aria-hidden="true"
        className={`mt-1 size-2 shrink-0 rounded-full ${
          health.kind === "online"
            ? "bg-shell-ok"
            : health.kind === "offline"
              ? "bg-shell-bad"
              : "animate-pulse bg-shell-muted"
        }`}
      />
      {health.kind === "loading" && "Connecting to the backend…"}
      {health.kind === "online" && (
        <span className="grid min-w-0">
          <span className="text-foreground">Backend online</span>
          <span className="truncate font-mono">{health.data.llm_model}</span>
        </span>
      )}
      {health.kind === "offline" && (
        <span className="grid min-w-0" title={health.message}>
          <span className="text-foreground">Backend offline</span>
          <span>
            Start it with <span className="font-mono break-all">uv run python -m backend.main</span>
          </span>
        </span>
      )}
    </p>
  )
}
