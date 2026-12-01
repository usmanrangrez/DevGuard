export type FindingSource = "security" | "policy_rag"
export type Severity = "HIGH" | "MEDIUM" | "LOW"
export type Verdict = "APPROVE" | "REQUEST_CHANGES" | "COMMENT"
export type HumanAction = "approve" | "edit" | "reject"

export interface Finding {
  source: FindingSource
  severity: Severity
  file_path: string
  line_hint: string
  title: string
  explanation: string
  suggested_fix: string
  policy_citation: string | null
}

export interface ReviewDraft {
  verdict: Verdict
  summary: string
  findings: Finding[]
}

export interface PolicyUploadResponse {
  policy_id: string
  filename: string
  chunks_indexed: number
}

export interface StartReviewRequest {
  pr_url: string
  policy_id: string
}

export interface ResumeReviewRequest {
  action: HumanAction
  edited_draft?: ReviewDraft
}

export interface ResumeReviewResponse {
  thread_id: string
  human_decision: HumanAction
  published_result: string
  draft: ReviewDraft
}

// Backend stores verdict/human_decision as plain `str` (not Literal),
// so we type them honestly as string. Tighten both sides later.
export interface ReviewRecord {
  thread_id: string
  pr_url: string
  policy_id: string
  verdict: string
  human_decision: string
  draft: ReviewDraft
  created_at: string // ISO-8601 UTC, e.g. "2026-12-01T21:47:00+00:00"
}

export interface HealthResponse {
  status: "ok"
  llm_model: string
  embedding_model: string
}

//SSE events 

export type NodeName =
  | "fetch_pr_diff"
  | "security_audit"
  | "policy_rag_audit"
  | "synthesize_review"
  | "publish_review"

export interface ProgressData {
  node: NodeName
  status: "started" | "done" | "awaiting_human"
  chars?: number
  count?: number 
  input_findings?: number 
  verdict?: Verdict
  decision?: HumanAction 
}

export type ReviewStreamEvent =
  | { type: "started"; thread_id: string }
  | { type: "progress"; data: ProgressData }
  | { type: "token"; content: string }
  | { type: "awaiting_human"; thread_id: string; draft: ReviewDraft | null }
  | { type: "error"; detail: string }