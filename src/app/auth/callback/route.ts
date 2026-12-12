import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { readAuthConfig } from "../../../features/authentication/config";
import { providerCallbackCode, resumeDestination } from "../../../features/authentication/policy";
import { accountClient, accountCookie, continueCookie } from "../../../lib/supabase/server";

export async function GET(request: NextRequest) {
  const config = readAuthConfig();
  if (!config) return new Response("Account services are unavailable.", { status: 503 });
  const code = providerCallbackCode(request.nextUrl.searchParams);
  const jar = await cookies();
  const next = resumeDestination(jar.get(continueCookie)?.value ?? "/account");
  let destination = "/login?status=callback";
  if (
    code &&
    config.google &&
    request.nextUrl.origin === config.origin &&
    jar.has(continueCookie)
  ) {
    try {
      const result = await (await accountClient(config, true)).auth.exchangeCodeForSession(code);
      if (!result.error && result.data.user?.email_confirmed_at && result.data.session)
        destination = next;
    } catch {
      // Return the same safe failure destination for provider and callback errors.
    }
  }
  jar.set(continueCookie, "", { ...accountCookie(config), maxAge: 0 });
  const response = NextResponse.redirect(new URL(destination, config.origin), 303);
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
