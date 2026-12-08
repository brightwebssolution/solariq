import type { MetadataRoute } from "next";
import { publicPaths } from "../content/public-pages";
import { allowsIndexing, publicOrigin } from "../lib/seo/public-metadata";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  if (!allowsIndexing) return [];
  return publicPaths.map((path) => ({ url: new URL(path, publicOrigin).href }));
}
