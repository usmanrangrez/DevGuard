import { useId } from "react"
import { motion } from "motion/react"

interface SlidingTabsProps<T extends string> {
  label: string
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}

/** Segmented control whose highlight slides between options (motion layoutId). */
export function SlidingTabs<T extends string>({ label, options, value, onChange }: SlidingTabsProps<T>) {
  const layoutId = useId()
  return (
    <div role="tablist" aria-label={label} className="inline-flex w-fit justify-self-start rounded-lg border border-border bg-muted p-1">
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(option.value)}
            className={`relative cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40 ${
              selected ? "text-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {selected && (
              <motion.span
                layoutId={layoutId}
                className="absolute inset-0 rounded-md bg-background shadow-[0_1px_2px_rgb(0_0_0/0.1)] dark:bg-accent"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            )}
            <span className="relative">{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}
