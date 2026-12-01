import { useEffect, useMemo, useState } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { ArrowLeft01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons"
import { Link, NavLink, useNavigate, useParams } from "react-router"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { DOC_GROUPS, DOC_PAGES } from "@/pages/docs/content"

function useActiveHeading(ids: string[]) {
  const [active, setActive] = useState<string | null>(null)

  useEffect(() => {
    const elements = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => el !== null)
    if (elements.length === 0) return
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting)
        if (visible.length > 0) setActive(visible[0].target.id)
      },
      { rootMargin: "-80px 0px -70% 0px" },
    )
    elements.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [ids])

  return active
}

function DocsNav() {
  return (
    <nav aria-label="Documentation" className="grid gap-6">
      {DOC_GROUPS.map((group) => (
        <div key={group} className="grid gap-1.5">
          <h2 className="px-3 text-xs font-semibold text-muted-foreground">{group}</h2>
          <ul className="grid gap-0.5">
            {DOC_PAGES.filter((page) => page.group === group).map((page) => (
              <li key={page.slug}>
                <NavLink
                  to={`/docs/${page.slug}`}
                  className={({ isActive }) =>
                    `block rounded-md px-3 py-1.5 text-sm transition-colors ${
                      isActive
                        ? "bg-primary/10 font-medium text-primary"
                        : "text-muted-foreground hover:bg-accent hover:text-foreground"
                    }`
                  }
                >
                  {page.title}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}

export function DocsPage() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const index = DOC_PAGES.findIndex((page) => page.slug === slug)
  const page = index >= 0 ? DOC_PAGES[index] : null
  const prev = index > 0 ? DOC_PAGES[index - 1] : null
  const next = index >= 0 && index < DOC_PAGES.length - 1 ? DOC_PAGES[index + 1] : null
  const ids = useMemo(() => page?.toc.map((item) => item.id) ?? [], [page])
  const active = useActiveHeading(ids)

  useEffect(() => {
    document.title = page ? `${page.title} | DevGuard docs` : "Page not found | DevGuard docs"
  }, [page])

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <SiteHeader />
      <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[14rem_minmax(0,1fr)] xl:grid-cols-[14rem_minmax(0,1fr)_12rem]">
        <aside className="hidden lg:block">
          <div className="sticky top-14 max-h-[calc(100dvh-3.5rem)] overflow-y-auto py-10">
            <DocsNav />
          </div>
        </aside>

        <main className="min-w-0 py-10 lg:py-12">
          <label className="mb-8 grid gap-1.5 lg:hidden">
            <span className="text-sm font-medium">Section</span>
            <select
              value={page?.slug ?? ""}
              onChange={(event) => navigate(`/docs/${event.target.value}`)}
              className="h-10 cursor-pointer rounded-md border border-input bg-background px-3 text-sm"
            >
              {DOC_GROUPS.map((group) => (
                <optgroup key={group} label={group}>
                  {DOC_PAGES.filter((item) => item.group === group).map((item) => (
                    <option key={item.slug} value={item.slug}>
                      {item.title}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>

          {page ? (
            <article>
              <p className="text-sm font-medium text-primary">{page.group}</p>
              <h1 className="mt-2 text-4xl font-bold tracking-[-0.035em]">{page.title}</h1>
              <p className="mt-3 max-w-[60ch] text-lg leading-relaxed text-muted-foreground">{page.description}</p>
              <div className="mt-10 border-t border-border pt-10">{page.body}</div>

              <nav aria-label="Previous and next page" className="mt-16 grid gap-3 border-t border-border pt-8 sm:grid-cols-2">
                {prev ? (
                  <Link
                    to={`/docs/${prev.slug}`}
                    className="group grid gap-1 rounded-lg border border-border px-4 py-3 transition-colors hover:border-primary/50"
                  >
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <HugeiconsIcon icon={ArrowLeft01Icon} size={14} strokeWidth={2} aria-hidden="true" />
                      Previous
                    </span>
                    <span className="text-sm font-medium group-hover:text-primary">{prev.title}</span>
                  </Link>
                ) : (
                  <span />
                )}
                {next && (
                  <Link
                    to={`/docs/${next.slug}`}
                    className="group grid gap-1 rounded-lg border border-border px-4 py-3 text-right transition-colors hover:border-primary/50"
                  >
                    <span className="flex items-center justify-end gap-1 text-xs text-muted-foreground">
                      Next
                      <HugeiconsIcon icon={ArrowRight01Icon} size={14} strokeWidth={2} aria-hidden="true" />
                    </span>
                    <span className="text-sm font-medium group-hover:text-primary">{next.title}</span>
                  </Link>
                )}
              </nav>
            </article>
          ) : (
            <div className="grid gap-4">
              <h1 className="text-3xl font-bold tracking-tight">This page doesn't exist</h1>
              <p className="text-muted-foreground">It may have moved. Start from the introduction instead.</p>
              <Link to="/docs/introduction" className="font-medium text-primary hover:underline">
                Go to the introduction
              </Link>
            </div>
          )}
        </main>

        {page && (
          <aside className="hidden xl:block">
            <div className="sticky top-14 py-12">
              <h2 className="text-xs font-semibold text-muted-foreground">On this page</h2>
              <ul className="mt-3 grid gap-1 border-l border-border">
                {page.toc.map((item) => (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      className={`-ml-px block border-l py-1 pl-3 text-sm transition-colors ${
                        active === item.id
                          ? "border-primary text-foreground"
                          : "border-transparent text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {item.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        )}
      </div>
      <SiteFooter />
    </div>
  )
}
