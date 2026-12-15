import type { MetadataRoute } from "next";
import { publicPaths } from "../content/public-pages";
import { allowsIndexing, publicOrigin } from "../lib/seo/public-metadata";
import { publicEquipmentPages } from "../features/equipment/public-equipment";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!allowsIndexing) return [];
  const models = await publicEquipmentPages();
  const paths = [
    ...publicPaths,
    ...models
      .filter(({ editorial }) => editorial.index)
      .map(({ slug }) => "/solar-generators/" + slug),
  ];
  return paths.map((path) => ({ url: new URL(path, publicOrigin).href }));
}
