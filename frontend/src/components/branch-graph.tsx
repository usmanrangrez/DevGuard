import { useEffect, useRef } from "react"
import { animate, createDrawable } from "animejs"
import type { NodeName } from "@/api/types"
import type { StepStatus } from "@/components/pipeline-progress"
import { prefersReducedMotion } from "@/lib/theme"

/**
 * The review pipeline drawn as a git graph, matching backend/agent/graph.py:
 * main → fetch diff → forks into audit/security and audit/policy (in parallel)
 * → both merge into the draft commit → your decision → merged (or closed).
 * Each branch segment draws itself (anime.js) the moment its node starts.
 */

export type GraphOutcome = "published" | "rejected" | null

interface BranchGraphProps {
  steps: Record<NodeName, StepStatus>
  notes?: Partial<Record<NodeName, string>>
  outcome?: GraphOutcome
  className?: string
}

const NODE: Record<NodeName, { x: number; y: number; label: string }> = {
  fetch_pr_diff: { x: 160, y: 120, label: "Fetch diff" },
  security_audit: { x: 360, y: 50, label: "Security audit" },
  policy_rag_audit: { x: 360, y: 190, label: "Policy audit" },
  synthesize_review: { x: 560, y: 120, label: "Write draft" },
  publish_review: { x: 690, y: 120, label: "Your decision" },
}

type SegmentTarget = NodeName | "end"
interface Segment {
  id: string
  d: string
  /** The node whose start makes this segment draw. */
  target: SegmentTarget
}

const SEGMENTS: Segment[] = [
  { id: "main-in", d: "M 40 120 L 160 120", target: "fetch_pr_diff" },
  { id: "fork-security", d: "M 160 120 C 230 120 240 50 300 50 L 360 50", target: "security_audit" },
  { id: "fork-policy", d: "M 160 120 C 230 120 240 190 300 190 L 360 190", target: "policy_rag_audit" },
  { id: "merge-security", d: "M 360 50 L 440 50 C 500 50 500 120 560 120", target: "synthesize_review" },
  { id: "merge-policy", d: "M 360 190 L 440 190 C 500 190 500 120 560 120", target: "synthesize_review" },
  { id: "to-gate", d: "M 560 120 L 690 120", target: "publish_review" },
  { id: "to-main", d: "M 690 120 L 770 120", target: "end" },
]

function isActive(status: StepStatus) {
  return status !== "pending"
}

export function BranchGraph({ steps, notes = {}, outcome = null, className = "" }: BranchGraphProps) {
  const pathRefs = useRef(new Map<string, SVGPathElement>())
  const drawn = useRef(new Set<string>())

  useEffect(() => {
    const reduce = prefersReducedMotion()
    for (const segment of SEGMENTS) {
      const element = pathRefs.current.get(segment.id)
      if (!element) continue
      const shouldDraw = segment.target === "end" ? outcome !== null : isActive(steps[segment.target])
      const isDrawn = drawn.current.has(segment.id)
      if (shouldDraw && !isDrawn) {
        drawn.current.add(segment.id)
        animate(createDrawable(element), {
          draw: ["0 0", "0 1"],
          duration: reduce ? 0 : 450,
          ease: "inOutQuad",
        })
      } else if (!shouldDraw && isDrawn) {
        drawn.current.delete(segment.id)
        animate(createDrawable(element), { draw: "0 0", duration: 0 })
      } else if (!shouldDraw && !isDrawn) {
        animate(createDrawable(element), { draw: "0 0", duration: 0 })
      }
    }
  }, [steps, outcome])

  const description = (Object.keys(NODE) as NodeName[])
    .map((node) => `${NODE[node].label}: ${notes[node] ?? steps[node]}`)
    .join("; ")

  return (
    <div className={`max-w-full min-w-0 overflow-x-auto ${className}`}>
      <svg viewBox="0 0 800 240" className="block h-auto w-full min-w-[620px]" role="img" aria-label={`Review pipeline. ${description}`}>
        {/* Branch names, like `git log --graph` */}
        <g className="fill-muted-foreground font-mono text-[11px]">
          <text x="40" y="104">main</text>
          <text x="190" y="40">audit/security</text>
          <text x="190" y="210">audit/policy</text>
        </g>

        {/* Faint tracks show the whole route up front */}
        <g fill="none" className="stroke-border" strokeWidth="2" strokeLinecap="round">
          {SEGMENTS.map((segment) => (
            <path key={segment.id} d={segment.d} />
          ))}
        </g>

        {/* Live progress drawn over the tracks */}
        <g fill="none" strokeWidth="2.5" strokeLinecap="round">
          {SEGMENTS.map((segment) => (
            <path
              key={segment.id}
              ref={(el) => {
                if (el) pathRefs.current.set(segment.id, el)
                else pathRefs.current.delete(segment.id)
              }}
              d={segment.d}
              className={
                segment.id === "to-main" && outcome === "rejected" ? "stroke-muted-foreground" : "stroke-primary"
              }
            />
          ))}
        </g>

        {/* Start commit and the final merge back into main */}
        <circle cx="40" cy="120" r="5" className="fill-muted-foreground" />
        <g>
          <circle
            cx="770"
            cy="120"
            r="7"
            className={
              outcome === "published"
                ? "fill-diff-add"
                : outcome === "rejected"
                  ? "fill-muted-foreground"
                  : "fill-background stroke-border"
            }
            strokeWidth="2"
          />
          <text x="770" y="150" textAnchor="middle" className="fill-muted-foreground text-[11px]">
            {outcome === "published" ? "merged" : outcome === "rejected" ? "closed" : "merge"}
          </text>
        </g>

        {(Object.keys(NODE) as NodeName[]).map((node) => {
          const { x, y, label } = NODE[node]
          const status = steps[node]
          const below = y >= 120
          const labelY = below ? y + 30 : notes[node] ? y - 37 : y - 22
          return (
            <g key={node}>
              {(status === "running" || status === "waiting") && (
                <circle
                  cx={x}
                  cy={y}
                  r="14"
                  className={`animate-pulse ${status === "waiting" ? "fill-sev-medium/25" : "fill-primary/25"}`}
                />
              )}
              <circle
                cx={x}
                cy={y}
                r="8"
                strokeWidth="2.5"
                className={
                  status === "done"
                    ? "fill-primary stroke-primary"
                    : status === "waiting"
                      ? "fill-sev-medium stroke-sev-medium"
                      : status === "running"
                        ? "fill-background stroke-primary"
                        : "fill-background stroke-border"
                }
              />
              {status === "done" && (
                <path
                  d={`M ${x - 3.5} ${y} l 2.5 2.5 l 4.5 -5`}
                  fill="none"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="stroke-primary-foreground"
                />
              )}
              <text
                x={x}
                y={labelY}
                textAnchor="middle"
                className={`text-[13px] font-medium ${status === "pending" ? "fill-muted-foreground" : "fill-foreground"}`}
              >
                {label}
              </text>
              {notes[node] && (
                <text x={x} y={labelY + 16} textAnchor="middle" className="fill-muted-foreground text-[11px]">
                  {notes[node]}
                </text>
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}
