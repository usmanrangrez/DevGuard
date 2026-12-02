import { HugeiconsIcon } from "@hugeicons/react"
import { BookOpen01Icon, Delete02Icon, File01Icon, PencilEdit02Icon, UndoIcon } from "@hugeicons/core-free-icons"
import type { Finding } from "@/api/types"
import { SeverityBadge } from "@/components/review-badges"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

interface FindingItemProps {
  finding: Finding
  /** Edit mode only: whether this finding is excluded from the published draft. */
  removed?: boolean
  onToggleRemoved?: () => void
  /** Edit mode only: opens the inline editor for this finding. */
  onEdit?: () => void
}

/**
 * One finding, anchored to its file like a GitHub review comment.
 * The suggested fix renders as a "+" hunk.
 */
export function FindingItem({ finding, removed = false, onToggleRemoved, onEdit }: FindingItemProps) {
  const fixLines = finding.suggested_fix.trim().split("\n")

  return (
    <article
      className={`overflow-hidden rounded-lg border border-border bg-surface transition-opacity ${removed ? "opacity-55" : ""}`}
    >
      <header className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-border bg-muted px-4 py-2">
        <HugeiconsIcon icon={File01Icon} size={14} strokeWidth={1.8} className="text-muted-foreground" aria-hidden="true" />
        <span className="min-w-0 font-mono text-[0.8125rem] break-all">{finding.file_path}</span>
        {finding.line_hint && (
          <span className="font-mono text-xs text-muted-foreground">{finding.line_hint}</span>
        )}
        <span className="ml-auto flex items-center gap-1.5">
          <SeverityBadge severity={finding.severity} />
          <Badge tone="outline">{finding.source === "security" ? "Security" : "Policy"}</Badge>
          {onEdit && !removed && (
            <Button type="button" variant="ghost" size="sm" onClick={onEdit}>
              <HugeiconsIcon icon={PencilEdit02Icon} size={14} strokeWidth={1.8} data-icon="inline-start" />
              Edit
            </Button>
          )}
          {onToggleRemoved && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onToggleRemoved}
              aria-pressed={removed}
            >
              <HugeiconsIcon icon={removed ? UndoIcon : Delete02Icon} size={14} strokeWidth={1.8} data-icon="inline-start" />
              {removed ? "Keep" : "Remove"}
            </Button>
          )}
        </span>
      </header>

      <div className="grid gap-2 px-4 py-3.5">
        <h4 className={`text-[0.9375rem] font-semibold ${removed ? "line-through" : ""}`}>{finding.title}</h4>
        <p className="max-w-[72ch] text-sm leading-relaxed text-muted-foreground">{finding.explanation}</p>
        {finding.policy_citation && (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <HugeiconsIcon icon={BookOpen01Icon} size={14} strokeWidth={1.8} aria-hidden="true" />
            <cite className="not-italic">{finding.policy_citation}</cite>
          </p>
        )}
      </div>

      {fixLines.length > 0 && fixLines[0] !== "" && (
        <div className="border-t border-border">
          <p className="px-4 pt-2.5 text-xs font-medium text-muted-foreground">Suggested fix</p>
          <pre className="mt-1.5 mb-0 overflow-x-auto pb-2 font-mono text-[0.8125rem] leading-relaxed">
            {fixLines.map((line, index) => (
              <span key={index} className="flex bg-diff-add-bg px-4">
                <span aria-hidden="true" className="w-5 shrink-0 text-diff-add select-none">
                  +
                </span>
                <span className="whitespace-pre-wrap break-words">{line}</span>
              </span>
            ))}
          </pre>
        </div>
      )}
    </article>
  )
}
