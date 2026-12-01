import type { ReactNode } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { Alert02Icon, InformationCircleIcon } from "@hugeicons/core-free-icons"

/** Building blocks for docs pages. Headings get ids so the "On this page" list can link to them. */

export function H2({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} className="group mt-12 scroll-mt-24 text-2xl font-semibold tracking-tight first:mt-0">
      <a href={`#${id}`} className="outline-none focus-visible:underline">
        {children}
      </a>
    </h2>
  )
}

export function H3({ children }: { children: ReactNode }) {
  return <h3 className="mt-8 text-lg font-semibold">{children}</h3>
}

export function P({ children }: { children: ReactNode }) {
  return <p className="mt-4 max-w-[70ch] text-[0.9375rem] leading-[1.75] text-foreground/90">{children}</p>
}

export function C({ children }: { children: ReactNode }) {
  return (
    <code className="rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-[0.8125rem]">{children}</code>
  )
}

export function UL({ children }: { children: ReactNode }) {
  return (
    <ul className="mt-4 grid max-w-[70ch] list-disc gap-2 pl-5 text-[0.9375rem] leading-[1.7] text-foreground/90 marker:text-muted-foreground">
      {children}
    </ul>
  )
}

export function OL({ children }: { children: ReactNode }) {
  return (
    <ol className="mt-4 grid max-w-[70ch] list-decimal gap-2 pl-5 text-[0.9375rem] leading-[1.7] text-foreground/90 marker:text-muted-foreground">
      {children}
    </ol>
  )
}

export function Callout({ tone = "info", title, children }: { tone?: "info" | "warning"; title: string; children: ReactNode }) {
  return (
    <aside
      className={`mt-6 flex max-w-[70ch] gap-3 rounded-lg border px-4 py-3 ${
        tone === "warning" ? "border-sev-medium/40 bg-sev-medium-bg" : "border-primary/30 bg-primary/8"
      }`}
    >
      <HugeiconsIcon
        icon={tone === "warning" ? Alert02Icon : InformationCircleIcon}
        size={18}
        strokeWidth={1.8}
        className={`mt-0.5 shrink-0 ${tone === "warning" ? "text-sev-medium" : "text-primary"}`}
        aria-hidden="true"
      />
      <div className="grid gap-1 text-sm leading-relaxed">
        <p className="font-semibold">{title}</p>
        <div className="text-foreground/90">{children}</div>
      </div>
    </aside>
  )
}

export function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="mt-6 overflow-x-auto rounded-lg border border-border">
      <table className="w-full min-w-[520px] border-collapse text-left text-sm">
        <thead className="bg-muted">
          <tr>
            {head.map((cell) => (
              <th key={cell} scope="col" className="border-b border-border px-4 py-2.5 font-semibold">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex} className="border-b border-border last:border-b-0">
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} className="px-4 py-2.5 align-top leading-relaxed text-foreground/90">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Endpoint({ method, path }: { method: "GET" | "POST"; path: string }) {
  return (
    <p className="mt-4 flex flex-wrap items-center gap-2 font-mono text-sm">
      <span
        className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
          method === "GET" ? "bg-diff-add-bg text-diff-add" : "bg-primary/12 text-primary"
        }`}
      >
        {method}
      </span>
      <span>{path}</span>
    </p>
  )
}
