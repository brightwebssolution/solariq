import Link from "next/link";
import type { ReactNode } from "react";
import { site } from "../../config/site";

export function SiteShell({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-10 focus:rounded-md focus:bg-surface focus:px-4 focus:py-3"
      >
        Skip to content
      </a>
      <header className="border-b border-line bg-surface">
        <div className="page-width flex min-h-16 items-center">
          <Link
            href="/"
            prefetch={false}
            className="inline-flex min-h-11 items-center text-xl font-semibold tracking-tight text-accent"
          >
            {site.name}
          </Link>
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className="flex-1 focus-visible:-outline-offset-2">
        {children}
      </main>
      <footer className="border-t border-line bg-surface">
        <div className="page-width py-5 text-sm text-muted">A product by {site.publisher}</div>
      </footer>
    </div>
  );
}
