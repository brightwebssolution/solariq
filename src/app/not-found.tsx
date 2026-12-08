import Link from "next/link";
import { SiteShell } from "../components/layout/site-shell";

export default function NotFound() {
  return (
    <SiteShell>
      <div className="page-width content-section">
        <div className="page-intro">
          <h1>Page not found</h1>
          <p>Find the public calculators and planning guides from the SolarIQ homepage.</p>
        </div>
        <Link className="button primary" href="/" prefetch={false}>
          Return to SolarIQ
        </Link>
      </div>
    </SiteShell>
  );
}
