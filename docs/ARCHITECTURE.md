# Architecture
Modular monolith: Next.js App Router, React, strict TypeScript, Tailwind, accessible shadcn components as needed, Zod, Recharts lazy-loaded, Supabase Auth/Postgres, Vitest, Playwright, pnpm, GitHub Actions, Vercel. Phase 1 pins the installed framework and tooling in `package.json` and `pnpm-lock.yaml`. Hosting and later-phase libraries remain subject to their phase gates.
```
src/
  app/ (public)/ (auth)/ (dashboard)/ (admin)/ api/ auth/callback/
  components/ ui/ layout/ shared/ charts/
  features/ battery-runtime/ solar-generation/ solar-battery/ system-sizing/
            energy-simulation/ comparison/ appliances/ reports/ authentication/ saved-systems/ administration/
  core/energy/ battery.ts inverter.ts solar.ts runtime.ts simulation.ts sizing.ts units.ts defaults.ts types.ts validation.ts
  lib/ supabase/ security/ seo/ validation/
  server/ actions/ services/ repositories/ authorization/
  config/ hooks/ styles/
supabase/migrations/
tests/ integration/ e2e/
.github/workflows/
```
The Phase 1 public route group composes the shell and shared metadata. Theme tokens follow the system preference in CSS, public metadata reads only the optional site origin, and the routes run without auth configuration. The tree above describes future module boundaries. Create folders only when needed. Routes compose features; features call core and shared UI; core imports no React, DB, network or browser APIs. Server services call core and repositories; repositories encapsulate persistence. Server-only modules cannot be imported by client components. Use server components for public editorial content, client islands for forms and charts. Auth-dependent pages dynamic/private; never cache personalized data publicly. Guest storage versioned and validated on read. Shared URLs use bounded versioned schema, no PII, no secrets; reject malformed payloads. PDF uses same calculation result contract and lazy imports. Future scanner adapter server-side, separate from engine. Record architecture decisions and alternatives in DECISIONS.md. Avoid empty scaffolding, global state unless necessary, and premature microservices.
