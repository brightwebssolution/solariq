import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteShell } from "../../components/layout/site-shell";
import "./account.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Account",
  robots: { index: false, follow: false },
};

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <SiteShell>
      <div className="page-width auth-page">{children}</div>
    </SiteShell>
  );
}
