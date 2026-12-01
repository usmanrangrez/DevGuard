import type { HumanAction, Severity, Verdict } from "@/api/types"

const VERDICT_LABEL: Record<Verdict, string> = {
  APPROVE: "Approve",
  REQUEST_CHANGES: "Request changes",
  COMMENT: "Comment",
}

const DECISION_LABEL: Record<HumanAction, string> = {
  approve: "Approved",
  edit: "Edited and published",
  reject: "Rejected",
}

const SEVERITY_LABEL: Record<Severity, string> = {
  HIGH: "High",
  MEDIUM: "Medium",
  LOW: "Low",
}

export function isVerdict(value: string): value is Verdict {
  return value in VERDICT_LABEL
}

export function isHumanAction(value: string): value is HumanAction {
  return value in DECISION_LABEL
}

/** "REQUEST_CHANGES" → "Request changes". Unknown values pass through. */
export function verdictLabel(value: string): string {
  return isVerdict(value) ? VERDICT_LABEL[value] : value
}

export function decisionLabel(value: string): string {
  return isHumanAction(value) ? DECISION_LABEL[value] : value
}

export function severityLabel(value: Severity): string {
  return SEVERITY_LABEL[value]
}

/** "https://github.com/owner/repo/pull/12" → "owner/repo#12". */
export function prLabel(url: string): string {
  const match = /github\.com\/([^/]+)\/([^/]+)\/pull\/(\d+)/.exec(url)
  return match ? `${match[1]}/${match[2]}#${match[3]}` : url
}

const relative = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" })
const absolute = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" })

/** ISO timestamp → "5 minutes ago" (falls back to a date after a week). */
export function timeAgo(iso: string, now: number = Date.now()): string {
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return iso
  const seconds = Math.round((then - now) / 1000)
  const abs = Math.abs(seconds)
  if (abs < 60) return relative.format(seconds, "second")
  if (abs < 3600) return relative.format(Math.round(seconds / 60), "minute")
  if (abs < 86400) return relative.format(Math.round(seconds / 3600), "hour")
  if (abs < 604800) return relative.format(Math.round(seconds / 86400), "day")
  return absolute.format(then)
}

export function fullDate(iso: string): string {
  const then = new Date(iso)
  return Number.isNaN(then.getTime()) ? iso : absolute.format(then)
}

export function plural(count: number, one: string, many: string = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`
}
