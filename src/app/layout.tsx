import type { Metadata } from "next";
import type { ReactNode } from "react";
import { parseSiteOrigin, site } from "../config/site";
import "./globals.css";

const siteOrigin = parseSiteOrigin(process.env.NEXT_PUBLIC_SITE_URL);

export const metadata: Metadata = {
  title: { default: site.name + " by " + site.publisher, template: "%s | " + site.name },
  description: site.description,
  applicationName: site.name,
  ...(siteOrigin && { metadataBase: new URL(siteOrigin) }),
  ...(!siteOrigin?.startsWith("https://") && { robots: { index: false, follow: false } }),
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-canvas font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
