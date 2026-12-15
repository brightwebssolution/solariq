import type { NextConfig } from "next";

const baseline =
  "base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; worker-src 'self'";
const previewScriptPolicy =
  "script-src 'self'; style-src 'self'; base-uri 'none'; object-src 'none'";

const nextConfig: NextConfig = {
  agentRules: false,
  experimental: { agentUpgrade: false },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          ...(process.env.NODE_ENV === "production"
            ? [
                { key: "Content-Security-Policy", value: baseline },
                { key: "Content-Security-Policy-Report-Only", value: previewScriptPolicy },
              ]
            : []),
        ],
      },
      ...[
        "/login",
        "/register",
        "/verify-email",
        "/forgot-password",
        "/reset-password",
        "/account/:path*",
        "/admin/:path*",
        "/equipment-request",
        "/auth/:path*",
      ].map((source) => ({
        source,
        headers: [
          { key: "Cache-Control", value: "private, no-store, max-age=0" },
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          // Native same-origin form submissions need an Origin header before hydration.
          {
            key: "Referrer-Policy",
            value: source.startsWith("/auth/") ? "no-referrer" : "strict-origin",
          },
        ],
      })),
      { source: "/solariq-offline.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
};
export default nextConfig;
