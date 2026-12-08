import { z } from "zod";

export const site = {
  name: "SolarIQ",
  publisher: "Bright Webs",
  tagline: "Know your power before you buy.",
  description: "Plan solar generation and battery backup before you choose equipment.",
};

const siteOriginSchema = z
  .string()
  .refine((value) => {
    const url = URL.parse(value);

    return (
      url !== null &&
      /^https?:\/\/[^/?#\\]+\/?$/i.test(value) &&
      !url.username &&
      !url.password &&
      (url.protocol === "https:" || ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
    );
  })
  .transform((value) => new URL(value).origin);

export function parseSiteOrigin(value: string | undefined): string | undefined {
  const configuredValue = value?.trim();
  if (!configuredValue) return undefined;

  const parsed = siteOriginSchema.safeParse(configuredValue);
  if (!parsed.success) {
    throw new Error(
      "NEXT_PUBLIC_SITE_URL must be an HTTPS origin without credentials, a path, query, or fragment. HTTP is allowed for loopback development only.",
    );
  }

  return parsed.data;
}
