import { HugeiconsIcon } from "@hugeicons/react"
import { GithubIcon } from "@hugeicons/core-free-icons"
import { Link, NavLink } from "react-router"
import { Logo } from "@/components/logo"
import { ThemeToggle } from "@/components/theme-toggle"
import { Button } from "@/components/ui/button"

import { REPO_URL } from "@/lib/site"

const LINKS = [
  { to: "/docs/introduction", label: "Docs", match: "/docs" },
  { to: "/docs/how-it-works", label: "How it works", match: "/docs/how-it-works" },
  { to: "/docs/api-reference", label: "API", match: "/docs/api-reference" },
]

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md supports-[backdrop-filter]:bg-background/75">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4 sm:px-6">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                `rounded-md px-3 py-1.5 text-sm transition-colors hover:text-foreground ${
                  isActive ? "text-foreground" : "text-muted-foreground"
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <Button asChild variant="ghost" size="icon" className="hidden sm:inline-flex">
            <a href={REPO_URL} target="_blank" rel="noreferrer" aria-label="DevGuard on GitHub">
              <HugeiconsIcon icon={GithubIcon} size={18} strokeWidth={1.8} />
            </a>
          </Button>
          <ThemeToggle />
          <Button asChild className="ml-1">
            <Link to="/app">Open workbench</Link>
          </Button>
        </div>
      </div>
    </header>
  )
}
