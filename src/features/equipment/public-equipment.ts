import "server-only";
import { cache } from "react";
import { z } from "zod";
import { readAuthConfig } from "../authentication/config";
import { portableStation } from "./catalog";

const page = z.object({
  publication_version: z.number().int().positive(),
  has_image: z.boolean(),
  slug: z
    .string()
    .max(96)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  specification: portableStation,
  editorial: z.strictObject({
    title: z.string().min(1).max(90),
    description: z.string().min(70).max(180),
    guide: z.string().min(350).max(4000),
    index: z.boolean(),
  }),
});

async function fetchPages(slug?: string) {
  const config = readAuthConfig();
  if (!config) return [];
  const url = new URL("/rest/v1/equipment_pages", config.provider);
  url.searchParams.set("select", "slug,publication_version,has_image,specification,editorial");
  url.searchParams.set("order", "slug");
  url.searchParams.set("limit", slug ? "1" : "180");
  if (slug) url.searchParams.set("slug", "eq." + slug);
  try {
    const response = await fetch(url, {
      headers: { apikey: config.key, accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) return [];
    const data: unknown = await response.json();
    if (!Array.isArray(data)) return [];
    return data.flatMap((item) => {
      const parsed = page.safeParse(item);
      return parsed.success && parsed.data.specification.id === parsed.data.slug
        ? [parsed.data]
        : [];
    });
  } catch {
    return [];
  }
}

export const publicEquipmentPages = cache(fetchPages);
