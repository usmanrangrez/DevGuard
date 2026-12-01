import type {
  HealthResponse,
  PolicyUploadResponse,
  ResumeReviewRequest,
  ResumeReviewResponse,
  ReviewRecord,
} from "@/api/types"

export const API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL ?? "http://127.0.0.1:8000"

export class ApiError extends Error {
  readonly status: number
  readonly detail: string

  constructor(status: number, detail: string) {
    super(`HTTP ${status}: ${detail}`)
    this.name = "ApiError"
    this.status = status
    this.detail = detail
  }
}

export async function readErrorDetail(res: Response): Promise<string> {
  try {
    const body: unknown = await res.json()
    if (typeof body === "object" && body !== null && "detail" in body) {
      const { detail } = body
      if (typeof detail === "string") return detail
      if (Array.isArray(detail)) {
        return detail
          .map((d) =>
            typeof d === "object" && d !== null && "msg" in d ? String(d.msg) : String(d),
          )
          .join("; ")
      }
    }
  } catch {
    // Body wasn't JSON; fall back to the status text below.
  }
  return res.statusText || "Request failed"
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, init)
  if (!res.ok) throw new ApiError(res.status, await readErrorDetail(res))
  return (await res.json()) as T
}

export function getHealth(signal?: AbortSignal) {
  return request<HealthResponse>("/health", { signal })
}

export function uploadPolicy(policyId: string, file: File, signal?: AbortSignal) {
  const form = new FormData()
  form.append("policy_id", policyId)
  form.append("file", file)
  return request<PolicyUploadResponse>("/api/policies/upload", {
    method: "POST",
    body: form,
    signal,
  })
}

export function listReviews(signal?: AbortSignal) {
  return request<ReviewRecord[]>("/api/reviews", { signal })
}

export function getReview(threadId: string, signal?: AbortSignal) {
  return request<ReviewRecord>(`/api/reviews/${encodeURIComponent(threadId)}`, { signal })
}

export function resumeReview(threadId: string, body: ResumeReviewRequest) {
  return request<ResumeReviewResponse>(
    `/api/reviews/${encodeURIComponent(threadId)}/resume`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  )
}