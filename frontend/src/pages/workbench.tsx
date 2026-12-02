import { useCallback, useState } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { Add01Icon, BookOpen01Icon } from "@hugeicons/core-free-icons"
import { Link } from "react-router"
import type { PolicyUploadResponse } from "@/api/types"
import { HealthStatus } from "@/components/health-status"
import { Logo } from "@/components/logo"
import { ThemeToggle } from "@/components/theme-toggle"
import { PolicyUpload } from "@/components/policy-upload"
import { SamplePolicyList } from "@/components/sample-policy-list"
import { ReviewDetailSheet } from "@/components/review-detail-sheet"
import { ReviewHistory } from "@/components/review-history"
import { ReviewRunner, type ActivePolicy } from "@/components/review-runner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"

const DEFAULT_POLICY: ActivePolicy = { id: "eng-v1" }

export function WorkbenchPage() {
  const [policy, setPolicy] = useState<ActivePolicy>(DEFAULT_POLICY)
  const [policyDialogOpen, setPolicyDialogOpen] = useState(false)
  const [runnerKey, setRunnerKey] = useState(0)
  const [historyVersion, setHistoryVersion] = useState(0)
  const [openThreadId, setOpenThreadId] = useState<string | null>(null)

  const refreshHistory = useCallback(() => setHistoryVersion((n) => n + 1), [])
  const openPolicyDialog = useCallback(() => setPolicyDialogOpen(true), [])

  function handlePolicyIndexed(result: PolicyUploadResponse) {
    setPolicy({ id: result.policy_id, filename: result.filename, chunks: result.chunks_indexed })
    setPolicyDialogOpen(false)
  }

  return (
    <div className="grid min-h-dvh bg-background text-foreground lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className="order-last flex flex-col border-t border-sidebar-border bg-sidebar lg:order-none lg:sticky lg:top-0 lg:h-dvh lg:border-t-0 lg:border-r">
        <div className="flex items-center justify-between gap-2 px-5 pt-5 pb-4">
          <Logo />
          <ThemeToggle />
        </div>

        <div className="px-4 pb-4">
          <Button type="button" size="lg" className="w-full" onClick={() => setRunnerKey((n) => n + 1)}>
            <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2} data-icon="inline-start" />
            New review
          </Button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto border-t border-sidebar-border px-3 py-4">
          <ReviewHistory key={historyVersion} selectedId={openThreadId} onSelect={setOpenThreadId} />
        </div>

        <div className="grid gap-3 border-t border-sidebar-border px-5 py-3">
          <Link
            to="/docs/introduction"
            className="flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <HugeiconsIcon icon={BookOpen01Icon} size={16} strokeWidth={1.8} aria-hidden="true" />
            Documentation
          </Link>
          <HealthStatus />
        </div>
      </aside>

      <main className="min-w-0 px-5 py-8 sm:px-8 lg:px-12">
        <div className="mx-auto grid max-w-4xl gap-8">
          <ReviewRunner
            key={runnerKey}
            policy={policy}
            onChangePolicy={openPolicyDialog}
            onSelectPolicy={(id) => setPolicy({ id })}
            onReviewResolved={refreshHistory}
          />
        </div>
      </main>

      <ReviewDetailSheet threadId={openThreadId} onClose={() => setOpenThreadId(null)} />

      <Dialog open={policyDialogOpen} onOpenChange={setPolicyDialogOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Upload a policy</DialogTitle>
            <DialogDescription>
              DevGuard splits the PDF into chunks and checks every review against them. New reviews switch to
              this policy.
            </DialogDescription>
          </DialogHeader>
          <PolicyUpload onUploaded={handlePolicyIndexed} />
          <div className="grid gap-2 border-t border-border pt-4">
            <h3 className="text-sm font-semibold">Or use a sample policy</h3>
            <p className="text-xs text-muted-foreground">
              Open any PDF to read the rules. Samples must be indexed on the server before a review can use them.
            </p>
            <SamplePolicyList
              onUse={(id) => {
                setPolicy({ id })
                setPolicyDialogOpen(false)
              }}
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
