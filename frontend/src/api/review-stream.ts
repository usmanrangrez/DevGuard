import { API_BASE_URL, ApiError, readErrorDetail } from "@/api/client"
import type { ReviewStreamEvent, StartReviewRequest } from "@/api/types"

export async function streamReview(
  body: StartReviewRequest,
  onEvent: (event: ReviewStreamEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/api/reviews/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify(body),
    signal,
  })

  if (!res.ok) throw new ApiError(res.status, await readErrorDetail(res))
  if (!res.body) throw new Error("This browser can't read streamed responses.")

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ""

  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += value

      let end = buffer.indexOf("\n\n")
      while (end !== -1) {
        const frame = buffer.slice(0, end)
        buffer = buffer.slice(end + 2)
        const event = parseFrame(frame)
        if (event) onEvent(event)
        end = buffer.indexOf("\n\n")
      }
    }
  } finally {
    reader.releaseLock()
  }
}

function parseFrame(frame: string): ReviewStreamEvent | null {
  const data = frame
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).trimStart())
    .join("\n")
  if (!data) return null
  return JSON.parse(data) as ReviewStreamEvent
}