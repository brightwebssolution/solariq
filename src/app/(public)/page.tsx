import type { Metadata } from "next";
import { parseSiteOrigin, site } from "../../config/site";

const siteOrigin = parseSiteOrigin(process.env.NEXT_PUBLIC_SITE_URL);

export const metadata: Metadata = {
  ...(siteOrigin?.startsWith("https://") && { alternates: { canonical: "/" } }),
  openGraph: {
    type: "website",
    title: site.name + " by " + site.publisher,
    description: site.description,
    ...(siteOrigin?.startsWith("https://") && { url: "/" }),
  },
};

export default function HomePage() {
  return (
    <section className="page-width py-20 sm:py-28 lg:py-36" aria-labelledby="home-title">
      <h1
        id="home-title"
        className="max-w-[15ch] text-4xl leading-[1.1] font-semibold tracking-tight sm:text-6xl"
      >
        {site.tagline}
      </h1>
      <p className="mt-5 max-w-[48ch] text-lg leading-relaxed text-muted sm:text-xl">
        {site.description}
      </p>
    </section>
  );
}
