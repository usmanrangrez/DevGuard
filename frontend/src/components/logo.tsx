import { Link } from "react-router"

/** DevGuard mark: a branch that forks and merges back, inside a rounded tile. */
export function LogoMark({ className = "size-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="8" className="fill-primary" />
      <g fill="none" className="stroke-primary-foreground" strokeWidth="2.2" strokeLinecap="round">
        <path d="M9 7v18" />
        <path d="M9 11c0 4 14 2 14 6v0c0 4-14 2-14 6" />
      </g>
      <g className="fill-primary-foreground">
        <circle cx="9" cy="7.5" r="2.4" />
        <circle cx="23" cy="17" r="2.4" />
        <circle cx="9" cy="24.5" r="2.4" />
      </g>
    </svg>
  )
}

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring/40">
      <LogoMark />
      <span className="text-[1.0625rem] font-semibold tracking-tight">DevGuard</span>
    </Link>
  )
}
