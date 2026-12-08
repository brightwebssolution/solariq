import type { Metadata } from "next";
import { parseSiteOrigin, site } from "../../config/site";

export const publicOrigin = parseSiteOrigin(process.env.NEXT_PUBLIC_SITE_URL);
export const allowsIndexing = Boolean(
  publicOrigin?.startsWith("https://") &&
  process.env.NODE_ENV === "production" &&
  process.env.SOLARIQ_ALLOW_INDEXING === "true" &&
  process.env.VERCEL_ENV !== "preview",
);

const socialImage = publicOrigin
  ? {
      url: new URL("/brand/solariq-social.png", publicOrigin).href,
      width: 1200,
      height: 630,
      type: "image/png",
      alt: "SolarIQ by Bright Webs. Know your power before you buy.",
    }
  : undefined;

export function publicMetadata(
  path: string,
  title: string,
  description: string,
  options: { absoluteTitle?: boolean; privatePage?: boolean } = {},
): Metadata {
  const index = allowsIndexing && !options.privatePage;
  const canonical = index ? new URL(path, publicOrigin).href : undefined;
  const socialTitle = options.absoluteTitle ? title : title + " | " + site.name;
  return {
    title: options.absoluteTitle ? { absolute: title } : title,
    description,
    robots: { index, follow: index },
    alternates: canonical ? { canonical } : undefined,
    openGraph: {
      title: socialTitle,
      description,
      url: canonical,
      siteName: site.name,
      type: "website",
      images: socialImage,
    },
    twitter: {
      title: socialTitle,
      description,
      card: socialImage ? "summary_large_image" : "summary",
      images: socialImage ? { url: socialImage.url, alt: socialImage.alt } : undefined,
    },
  };
}
