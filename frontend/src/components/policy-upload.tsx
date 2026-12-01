import { startTransition, useActionState } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { Upload01Icon } from "@hugeicons/core-free-icons"
import { ApiError, uploadPolicy } from "@/api/client"
import type { PolicyUploadResponse } from "@/api/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

// Mirrors backend limits in routes.py and validate_policy_id().
const MAX_PDF_BYTES = 10 * 1024 * 1024
const POLICY_ID_PATTERN = /^[A-Za-z0-9_-]+$/

type UploadState =
  | { kind: "idle" }
  | { kind: "error"; message: string }
  | { kind: "done"; result: PolicyUploadResponse }

async function uploadAction(_prev: UploadState, formData: FormData): Promise<UploadState> {
  const policyId = String(formData.get("policy_id") ?? "").trim()
  const file = formData.get("file")

  if (!POLICY_ID_PATTERN.test(policyId)) {
    return { kind: "error", message: "Use only letters, digits, - and _ in the policy ID." }
  }
  if (!(file instanceof File) || file.size === 0) {
    return { kind: "error", message: "Choose a PDF file to upload." }
  }
  if (!file.name.toLowerCase().endsWith(".pdf")) {
    return { kind: "error", message: "Only .pdf files are supported." }
  }
  if (file.size > MAX_PDF_BYTES) {
    return { kind: "error", message: "That PDF is over 10 MB. Choose a smaller file." }
  }

  try {
    const result = await uploadPolicy(policyId, file)
    return { kind: "done", result }
  } catch (err) {
    const message =
      err instanceof ApiError ? err.detail : "Couldn't reach the backend. Check that it's running."
    return { kind: "error", message }
  }
}

interface PolicyUploadProps {
  /** Called with the backend's result after the PDF has been indexed. */
  onUploaded: (result: PolicyUploadResponse) => void
}

export function PolicyUpload({ onUploaded }: PolicyUploadProps) {
  const [state, formAction, isPending] = useActionState(
    async (prev: UploadState, formData: FormData) => {
      const next = await uploadAction(prev, formData)
      if (next.kind === "done") onUploaded(next.result)
      return next
    },
    { kind: "idle" },
  )

  return (
    <form
      // Calling the action ourselves (instead of <form action>) stops React 19
      // from resetting the inputs, so a failed upload keeps what was typed.
      onSubmit={(event) => {
        event.preventDefault()
        const formData = new FormData(event.currentTarget)
        startTransition(() => formAction(formData))
      }}
      className="grid gap-4"
    >
      <div className="grid gap-1.5">
        <Label htmlFor="policy_id">Policy ID</Label>
        <Input
          id="policy_id"
          name="policy_id"
          placeholder="eng-v2"
          autoComplete="off"
          required
          aria-describedby="policy_id-hint"
          className="font-mono"
        />
        <p id="policy_id-hint" className="text-xs text-muted-foreground">
          Letters, digits, - and _ only.
        </p>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="policy_file">Policy PDF, up to 10 MB</Label>
        <Input id="policy_file" name="file" type="file" accept="application/pdf,.pdf" required />
      </div>

      <Button type="submit" size="lg" disabled={isPending}>
        <HugeiconsIcon icon={Upload01Icon} size={16} strokeWidth={1.8} data-icon="inline-start" />
        {isPending ? "Indexing…" : "Upload and index"}
      </Button>

      {state.kind === "error" && (
        <p role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      )}
    </form>
  )
}
