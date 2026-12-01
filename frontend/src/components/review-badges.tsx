import type { Severity } from "@/api/types"
import { Badge } from "@/components/ui/badge"
import { decisionLabel, severityLabel, verdictLabel } from "@/lib/format"

const SEVERITY_TONE = { HIGH: "high", MEDIUM: "medium", LOW: "low" } as const

export function SeverityBadge({ severity }: { severity: Severity }) {
  return <Badge tone={SEVERITY_TONE[severity]}>{severityLabel(severity)}</Badge>
}

export function VerdictBadge({ verdict }: { verdict: string }) {
  const tone = verdict === "APPROVE" ? "success" : verdict === "REQUEST_CHANGES" ? "danger" : "neutral"
  return <Badge tone={tone}>{verdictLabel(verdict)}</Badge>
}

export function DecisionBadge({ decision }: { decision: string }) {
  const tone = decision === "reject" ? "outline" : "neutral"
  return <Badge tone={tone}>{decisionLabel(decision)}</Badge>
}
