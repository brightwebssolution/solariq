import "server-only";

import { createServerClient, type CookieOptionsWithName } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { AuthConfig } from "../../features/authentication/config";

export const sessionCookie = "solariq-auth";
export const continueCookie = "solariq-auth-return";

export function accountCookie(config: AuthConfig): CookieOptionsWithName {
  return { path: "/", httpOnly: true, secure: config.secure, sameSite: "lax" };
}

export function sessionOptions(config: AuthConfig) {
  return { ...accountCookie(config), name: sessionCookie };
}

export const privateFetch: typeof fetch = (input, options) =>
  fetch(input, { ...options, cache: "no-store" });

export async function accountClient(config: AuthConfig, writable = false) {
  const jar = await cookies();
  return createServerClient(config.provider, config.key, {
    cookieOptions: sessionOptions(config),
    cookies: {
      encode: "tokens-only",
      getAll: () => jar.getAll(),
      setAll: (values) => {
        if (writable) for (const { name, value, options } of values) jar.set(name, value, options);
      },
    },
    global: { fetch: privateFetch },
  });
}

export async function clearAccountCookies(config: AuthConfig) {
  const jar = await cookies();
  for (const { name } of jar.getAll()) {
    if (
      name === sessionCookie ||
      name.startsWith(sessionCookie + ".") ||
      name === sessionCookie + "-code-verifier" ||
      name.startsWith(sessionCookie + "-code-verifier.") ||
      name === continueCookie
    ) {
      jar.set(name, "", { ...accountCookie(config), maxAge: 0 });
    }
  }
}

export function transientClient(config: AuthConfig) {
  return createClient(config.provider, config.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: privateFetch },
  });
}

export async function verifiedAccount(client: Awaited<ReturnType<typeof accountClient>>) {
  try {
    const { data, error } = await client.auth.getUser();
    return !error && data.user?.id && data.user.email_confirmed_at ? data.user : null;
  } catch {
    return null;
  }
}
