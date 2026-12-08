import Link from "next/link";
import { ShareLanding } from "../../../features/calculators/share-landing";
import { publicMetadata } from "../../../lib/seo/public-metadata";

export const metadata = publicMetadata(
  "/share",
  "Open a shared calculation",
  "Open a SolarIQ configuration shared with you.",
  { privatePage: true },
);

export default function SharePage() {
  return (
    <div className="page-width content-section">
      <div className="page-intro">
        <h1>Open a shared calculation</h1>
        <p>The configuration is read from your link and validated in this browser.</p>
      </div>
      <ShareLanding />
      <div>
        <Link href="/#calculators" className="text-link" prefetch={false}>
          Browse calculators
        </Link>
      </div>
    </div>
  );
}
