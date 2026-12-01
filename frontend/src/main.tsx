import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { createBrowserRouter, Navigate, RouterProvider } from "react-router"
import "./index.css"
import App from "./App.tsx"

// Each page is its own chunk, so the landing page doesn't download the workbench or docs.
const router = createBrowserRouter([
  {
    path: "/",
    Component: App,
    // Shown for the instant before a page's code chunk arrives.
    HydrateFallback: () => <div className="min-h-dvh bg-background" />,
    children: [
      { index: true, lazy: async () => ({ Component: (await import("./pages/landing")).LandingPage }) },
      { path: "app", lazy: async () => ({ Component: (await import("./pages/workbench")).WorkbenchPage }) },
      { path: "docs", element: <Navigate to="/docs/introduction" replace /> },
      { path: "docs/:slug", lazy: async () => ({ Component: (await import("./pages/docs")).DocsPage }) },
      { path: "*", lazy: async () => ({ Component: (await import("./pages/not-found")).NotFoundPage }) },
    ],
  },
])

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
