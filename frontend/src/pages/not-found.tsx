import { Link } from "react-router"
import { SiteHeader } from "@/components/site-header"
import { Button } from "@/components/ui/button"

export function NotFoundPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <SiteHeader />
      <main className="mx-auto grid max-w-xl gap-5 px-4 py-24 text-center sm:px-6">
        <p className="font-mono text-sm text-muted-foreground">404</p>
        <h1 className="text-4xl font-bold tracking-[-0.035em]">There's nothing at this address</h1>
        <p className="text-muted-foreground">The link may be old, or the page may have moved.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button asChild size="lg">
            <Link to="/">Go to the home page</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/docs/introduction">Browse the docs</Link>
          </Button>
        </div>
      </main>
    </div>
  )
}
