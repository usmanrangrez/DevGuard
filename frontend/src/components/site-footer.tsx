import { HugeiconsIcon } from "@hugeicons/react"
import { GithubIcon, Globe02Icon, Linkedin01Icon } from "@hugeicons/core-free-icons"
import { Link } from "react-router"
import { Logo } from "@/components/logo"
import { AUTHOR, REPO_URL } from "@/lib/site"

const AUTHOR_LINKS = [
  { label: "Portfolio", href: AUTHOR.links.portfolio, icon: Globe02Icon },
  { label: "LinkedIn", href: AUTHOR.links.linkedin, icon: Linkedin01Icon },
  { label: "GitHub", href: AUTHOR.links.github, icon: GithubIcon },
]

const COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "Workbench", to: "/app" },
      { label: "How it works", to: "/docs/how-it-works" },
      { label: "Policies", to: "/docs/policies" },
    ],
  },
  {
    title: "Docs",
    links: [
      { label: "Quickstart", to: "/docs/quickstart" },
      { label: "API reference", to: "/docs/api-reference" },
      { label: "Configuration", to: "/docs/configuration" },
    ],
  },
]

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="grid content-start gap-3">
          <Logo />
          <p className="max-w-[36ch] text-sm leading-relaxed text-muted-foreground">
            Security and engineering-policy review for GitHub pull requests, with a human decision before anything
            is saved.
          </p>
        </div>
        {COLUMNS.map((column) => (
          <div key={column.title} className="grid content-start gap-3">
            <h2 className="text-sm font-semibold">{column.title}</h2>
            <ul className="grid gap-2 text-sm">
              {column.links.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className="text-muted-foreground transition-colors hover:text-foreground">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-border">
        <div className="mx-auto grid max-w-6xl gap-5 px-4 py-10 sm:px-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
          <div className="grid gap-2">
            <h2 className="text-sm font-semibold">Built by {AUTHOR.name}</h2>
            <p className="max-w-[68ch] text-sm leading-relaxed text-muted-foreground">{AUTHOR.bio}</p>
          </div>
          <ul className="flex flex-wrap gap-2">
            {AUTHOR_LINKS.map((link) => (
              <li key={link.label}>
                <a
                  href={link.href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-9 items-center gap-2 rounded-md border border-input px-3 text-sm font-medium transition-colors hover:bg-accent"
                >
                  <HugeiconsIcon icon={link.icon} size={16} strokeWidth={1.8} aria-hidden="true" />
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-xs text-muted-foreground sm:px-6">
          {/* <span>Built by ~</span> */}
          <a href={REPO_URL} target="_blank" rel="noreferrer" className="hover:text-foreground">
            Source on GitHub
          </a>
        </div>
      </div>
    </footer>
  )
}
