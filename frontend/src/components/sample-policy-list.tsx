import { HugeiconsIcon } from "@hugeicons/react"
import { ArrowUpRight01Icon, File01Icon } from "@hugeicons/core-free-icons"
import { SAMPLE_POLICIES } from "@/lib/policies"

/** The bundled sample policies, each with a link that opens its PDF in a new tab. */
export function SamplePolicyList({ onUse }: { onUse?: (policyId: string) => void }) {
  return (
    <ul className="grid divide-y divide-border rounded-lg border border-border">
      {SAMPLE_POLICIES.map((policy) => (
        <li key={policy.id} className="flex items-start gap-3 px-3 py-2.5">
          <HugeiconsIcon icon={File01Icon} size={16} strokeWidth={1.8} className="mt-0.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <div className="grid min-w-0 flex-1 gap-0.5">
            <span className="text-sm font-medium">{policy.title}</span>
            <span className="text-xs text-muted-foreground">{policy.covers}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <a
              href={policy.pdf}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-primary hover:bg-accent"
              aria-label={`Open the ${policy.title} PDF`}
            >
              PDF
              <HugeiconsIcon icon={ArrowUpRight01Icon} size={12} strokeWidth={2} aria-hidden="true" />
            </a>
            {onUse && (
              <button
                type="button"
                onClick={() => onUse(policy.id)}
                className="inline-flex h-7 cursor-pointer items-center rounded-md px-2 text-xs font-medium hover:bg-accent"
              >
                Use
              </button>
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}
