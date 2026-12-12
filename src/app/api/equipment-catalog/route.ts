import { readAuthConfig } from "../../../features/authentication/config";
import { parseCatalog } from "../../../features/equipment/catalog";

const unavailable = () =>
  new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });

export async function GET() {
  const config = readAuthConfig();
  if (!config) return unavailable();
  const endpoint = new URL("/rest/v1/equipment_publications", config.provider);
  endpoint.search = new URLSearchParams({
    select: "payload",
    order: "version.desc",
    limit: "1",
  }).toString();
  try {
    const response = await fetch(endpoint, {
      headers: { apikey: config.key, accept: "application/json" },
      signal: AbortSignal.timeout(2500),
      cache: "no-store",
    });
    if (!response.ok) return unavailable();
    const data: unknown = await response.json();
    const parsed = parseCatalog(Array.isArray(data) ? data[0]?.payload : null);
    if (!parsed) return unavailable();
    return Response.json(parsed, {
      headers: { "Cache-Control": "public, max-age=60, s-maxage=300" },
    });
  } catch {
    return unavailable();
  }
}
