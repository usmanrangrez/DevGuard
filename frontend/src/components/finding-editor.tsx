import { useId, useState } from "react"
import type { Finding, Severity } from "@/api/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { severityLabel } from "@/lib/format"

const SEVERITIES: Severity[] = ["HIGH", "MEDIUM", "LOW"]

interface FindingEditorProps {
  finding: Finding
  onSave: (finding: Finding) => void
  onCancel: () => void
}

/**
 * Inline editor for one finding. The file, line, source and policy citation are evidence
 * from the audit, so they stay read-only; the reviewer edits the wording and severity.
 */
export function FindingEditor({ finding, onSave, onCancel }: FindingEditorProps) {
  const id = useId()
  const [draft, setDraft] = useState<Finding>(finding)
  const [error, setError] = useState<string | null>(null)

  function update<K extends keyof Finding>(key: K, value: Finding[K]) {
    setDraft((prev) => ({ ...prev, [key]: value }))
    setError(null)
  }

  function save() {
    if (!draft.title.trim() || !draft.explanation.trim()) {
      setError("Give the finding a title and an explanation.")
      return
    }
    onSave({
      ...draft,
      title: draft.title.trim(),
      explanation: draft.explanation.trim(),
      suggested_fix: draft.suggested_fix.trim(),
    })
  }

  return (
    <div className="grid gap-4 rounded-lg border border-primary/50 bg-card p-4 ring-2 ring-primary/15">
      <p className="text-xs text-muted-foreground">
        <span className="font-mono text-foreground">{finding.file_path}</span> {finding.line_hint}
        {finding.policy_citation && <> from {finding.policy_citation}</>}
      </p>

      <div className="grid gap-4 sm:grid-cols-[10rem_minmax(0,1fr)]">
        <div className="grid content-start gap-2">
          <Label htmlFor={`${id}-severity`}>Severity</Label>
          <select
            id={`${id}-severity`}
            value={draft.severity}
            onChange={(event) => update("severity", event.target.value as Severity)}
            className="h-9 cursor-pointer rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/35"
          >
            {SEVERITIES.map((value) => (
              <option key={value} value={value}>
                {severityLabel(value)}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`${id}-title`}>Title</Label>
          <Input id={`${id}-title`} value={draft.title} onChange={(event) => update("title", event.target.value)} />
        </div>
      </div>

      <div className="grid gap-2">
        <Label htmlFor={`${id}-explanation`}>Explanation</Label>
        <Textarea
          id={`${id}-explanation`}
          value={draft.explanation}
          onChange={(event) => update("explanation", event.target.value)}
        />
      </div>

      <div className="grid gap-2">
        <Label htmlFor={`${id}-fix`}>Suggested fix</Label>
        <Textarea
          id={`${id}-fix`}
          value={draft.suggested_fix}
          onChange={(event) => update("suggested_fix", event.target.value)}
          className="font-mono text-[0.8125rem]"
        />
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="button" onClick={save}>
          Save finding
        </Button>
      </div>
    </div>
  )
}
