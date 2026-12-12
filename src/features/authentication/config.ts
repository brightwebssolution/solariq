import { parseSiteOrigin } from "../../config/site";

type AuthEnvironment = {
  NEXT_PUBLIC_SITE_URL?: string;
  NEXT_PUBLIC_SUPABASE_URL?: string;
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?: string;
  SOLARIQ_AUTH_GOOGLE?: string;
};

export function legacyKeyRole(value: string, role: string) {
  if (value.length > 4096 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(value))
    return false;
  try {
    const payload = JSON.parse(Buffer.from(value.split(".")[1], "base64url").toString("utf8"));
    return payload?.role === role;
  } catch {
    return false;
  }
}

export function readAuthConfig(
  env: AuthEnvironment = {
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    SOLARIQ_AUTH_GOOGLE: process.env.SOLARIQ_AUTH_GOOGLE,
  },
) {
  try {
    const origin = parseSiteOrigin(env.NEXT_PUBLIC_SITE_URL);
    const provider = parseSiteOrigin(env.NEXT_PUBLIC_SUPABASE_URL);
    const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
    if (!origin || !provider || !key) return null;
    if (!/^sb_publishable_[A-Za-z0-9_-]{16,160}$/.test(key) && !legacyKeyRole(key, "anon"))
      return null;
    return {
      origin,
      provider,
      key,
      secure: origin.startsWith("https:"),
      google: env.SOLARIQ_AUTH_GOOGLE === "true",
    };
  } catch {
    return null;
  }
}

export type AuthConfig = NonNullable<ReturnType<typeof readAuthConfig>>;
