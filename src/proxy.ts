import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { readAuthConfig } from "./features/authentication/config";
import { privateFetch, sessionCookie, sessionOptions } from "./lib/supabase/server";

export async function proxy(request: NextRequest) {
  const auth = readAuthConfig();
  let response = NextResponse.next({ request });
  if (
    auth &&
    request.method === "GET" &&
    request.cookies
      .getAll()
      .some(({ name }) => name === sessionCookie || name.startsWith(sessionCookie + "."))
  ) {
    const client = createServerClient(auth.provider, auth.key, {
      cookieOptions: sessionOptions(auth),
      cookies: {
        encode: "tokens-only",
        getAll: () => request.cookies.getAll(),
        setAll: (values) => {
          for (const { name, value } of values) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of values) response.cookies.set(name, value, options);
        },
      },
      global: { fetch: privateFetch },
    });
    try {
      await client.auth.getClaims();
    } catch {
      // The account page verifies identity independently and can handle provider outages.
    }
  }
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  return response;
}

export const config = { matcher: ["/account/:path*", "/admin/:path*"] };
