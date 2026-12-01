import { useEffect } from "react"
import { Outlet, ScrollRestoration, useLocation } from "react-router"

const TITLES: [RegExp, string][] = [
  [/^\/app/, "Workbench | DevGuard"],
  [/^\/$/, "DevGuard: PR security and policy review"],
]

/** Root layout shared by every route. Docs pages set their own titles. */
export default function App() {
  const { pathname } = useLocation()

  useEffect(() => {
    const match = TITLES.find(([pattern]) => pattern.test(pathname))
    if (match) document.title = match[1]
  }, [pathname])

  return (
    <>
      <Outlet />
      <ScrollRestoration />
    </>
  )
}
