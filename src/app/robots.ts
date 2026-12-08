import type { MetadataRoute } from "next";
import { allowsIndexing, publicOrigin } from "../lib/seo/public-metadata";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return allowsIndexing
    ? { rules: { userAgent: "*", allow: "/" }, sitemap: publicOrigin + "/sitemap.xml" }
    : { rules: { userAgent: "*", disallow: "/" } };
}
