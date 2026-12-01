import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

// Hand-written in shadcn's radix-mira style (the registry wasn't reachable
// when this was added). Safe to replace with `npx shadcn@latest add badge`.
const badgeVariants = cva(
  "inline-flex shrink-0 items-center gap-1 rounded-sm border px-1.5 py-0.5 text-xs/none font-medium whitespace-nowrap [&_svg]:pointer-events-none [&_svg]:size-3",
  {
    variants: {
      tone: {
        neutral: "border-border bg-secondary text-foreground",
        high: "border-transparent bg-sev-high-bg text-sev-high",
        medium: "border-transparent bg-sev-medium-bg text-sev-medium",
        low: "border-transparent bg-sev-low-bg text-sev-low",
        success: "border-transparent bg-diff-add-bg text-diff-add",
        danger: "border-transparent bg-diff-del-bg text-diff-del",
        outline: "border-border bg-transparent text-muted-foreground",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
)

function Badge({
  className,
  tone,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ tone }), className)} {...props} />
}

export { Badge }
