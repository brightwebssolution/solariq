import { readAuthConfig } from "../../../../features/authentication/config";
import { normalizeEquipmentPng, pngLimit } from "../../../../features/equipment/png";

const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const missing = () => new Response(null, { status: 404, headers });
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const config = readAuthConfig();
  const { slug } = await params;
  if (!config || slug.length > 96 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return missing();
  const url = new URL("/rest/v1/equipment_media", config.provider);
  url.search = new URLSearchParams({ slug: "eq." + slug, select: "png", limit: "1" }).toString();
  try {
    const response = await fetch(url, {
      headers: { apikey: config.key },
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) return missing();
    const data: unknown = await response.json();
    const hex = Array.isArray(data) ? data[0]?.png : null;
    if (
      typeof hex !== "string" ||
      hex.length > 2 + pngLimit * 2 ||
      !/^\\x(?:[0-9a-f]{2})+$/i.test(hex)
    )
      return missing();
    const bytes = normalizeEquipmentPng(Buffer.from(hex.slice(2), "hex"));
    if (!bytes) return missing();
    return new Response(new Uint8Array(bytes), {
      headers: { ...headers, "Content-Type": "image/png" },
    });
  } catch {
    return missing();
  }
}
