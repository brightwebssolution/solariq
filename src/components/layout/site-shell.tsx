import Link from "next/link";
import type { ReactNode } from "react";
import { site } from "../../config/site";
import { readAuthConfig } from "../../features/authentication/config";
import { MobileNavigation } from "./mobile-navigation";
import { ThemeControl } from "./theme-control";

const navigation = [
  { href: "/#calculators", label: "Calculators" },
  { href: "/compare", label: "Compare" },
  { href: "/appliance-wattage-guide", label: "Appliance guide" },
  { href: "/how-it-works", label: "How it works" },
];

function NavigationLinks() {
  return navigation.map(({ href, label }) => (
    <Link key={href} href={href} prefetch={false}>
      {label}
    </Link>
  ));
}

function BrandLink() {
  return (
    <Link href="/" prefetch={false} className="brand" aria-label={site.name}>
      {/* eslint-disable-next-line @next/next/no-img-element -- The fixed-size SVG is already optimized. */}
      <img src="/icon.svg" width={32} height={32} alt="" className="brand-mark" />
      <span>
        Solar<span className="brand-accent">IQ</span>
      </span>
    </Link>
  );
}

export function SiteShell({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="site-shell">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-20 focus:rounded-md focus:bg-surface focus:px-4 focus:py-3"
      >
        Skip to content
      </a>
      <header className="site-header">
        <div className="page-width header-inner">
          <BrandLink />
          <nav className="desktop-nav" aria-label="Primary">
            <NavigationLinks />
          </nav>
          <div className="header-actions">
            <ThemeControl />
            <MobileNavigation>
              <NavigationLinks />
            </MobileNavigation>
          </div>
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className="flex-1 focus-visible:-outline-offset-2">
        {children}
      </main>
      <footer className="site-footer">
        <div className="page-width footer-inner">
          <div>
            <BrandLink />
            <p>A product by {site.publisher}</p>
          </div>
          <nav aria-label="Footer">
            {readAuthConfig() ? (
              <Link href="/account" prefetch={false}>
                Account
              </Link>
            ) : null}
            <Link href="/about" prefetch={false}>
              About
            </Link>
            <Link href="/contact" prefetch={false}>
              Contact
            </Link>
            <Link href="/privacy" prefetch={false}>
              Privacy
            </Link>
            <Link href="/terms" prefetch={false}>
              Terms
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
