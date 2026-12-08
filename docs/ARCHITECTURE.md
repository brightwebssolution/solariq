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

## Phase 2 energy boundary

The only calculation entry points are `calculateEnergy` and `compareScenarios` in `src/core/energy/index.ts`. Both consume explicit JSON-compatible data, validate it and return plain result records. The validation module uses the existing Zod dependency and caps the supported request shape before schema parsing. The core performs no platform I/O or calls into the presentation or persistence layers.

The engine separates units and clock windows, defaults and versions, battery modeling, appliance demand, inverter conversion, solar measurement and modeling, runtime, one-step energy transfer, 24-hour simulation, and sizing. The module-level functions consume validated inputs. Battery, appliance and bus logic are reused across calculation modes. The simulation owns the time integration and sums the same small energy ledger at interval and daily levels. Scenario comparison invokes the public engine for each explicit input.

Phase 3 calculator routes can load the engine as needed and use its output for charts, status messages and exports. Persist the versioned input for reproducibility and keep presentation rounding in the caller. The Phase 1 shell stays independent of the engine chunk.
