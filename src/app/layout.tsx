import type { Metadata } from "next";
import type { ReactNode } from "react";
import { site } from "../config/site";
import { allowsIndexing, publicOrigin } from "../lib/seo/public-metadata";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: site.name + " by " + site.publisher, template: "%s | " + site.name },
  description: site.description,
  applicationName: site.name,
  metadataBase: publicOrigin ? new URL(publicOrigin) : undefined,
  robots: { index: allowsIndexing, follow: allowsIndexing },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-dvh bg-canvas font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
