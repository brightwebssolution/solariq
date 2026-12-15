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

## Public experience · Phase 3

The public shell and page copy use static Server Components. The five calculator routes import a client interface. A feature adapter turns editable inputs into the approved core requests. Calculation runs on submit or validated import, after the engine chunk resolves. Edits invalidate pending or rendered results. Results, SVG time series, guest persistence, share encoding and PDF generation consume versioned data through feature modules.

Guest storage uses a version-1 envelope per calculator and validates it on restore. The local copy may retain appliance labels. Share and JSON export use the same versioned shape, with an explicit allowlist for calculation fields and appliance data and no private labels. Share data uses uncompressed base64url in a fragment. Enforce 12,000 encoded characters, 8,192 decoded bytes and a 512 KiB JSON file ceiling. File and fragment shapes and array lengths are checked before they enter the engine.

Offline preparation loads the engine and persistence modules and asks the service worker to cache the current route and observed first-party static assets. The worker accepts requests from the same listed calculator path, verifies document script/style paths against the loaded asset list, writes the document only after required assets are available, and acknowledges readiness after cache verification. It stores immutable assets by content-hashed URL and keeps versioned, bounded route manifests. Old cache-schema versions are removed on activation. Cache reads cover the public calculator documents and immutable Next assets. A versioned route can be reloaded offline after preparation. The first use of PDF or advanced charts may need connectivity.

The catalog is a versioned local dataset with planning ranges clearly marked illustrative. The versioned engine remains authoritative for numbers. The PDF adapter uses results and assumptions from the same completed run.

## Authentication and owned data · Phase 4

The `(account)` route group and `/auth/callback` form the account boundary. Login, registration, verification, recovery and sensitive mutations use server actions. The browser uses ordinary forms and an accessible password visibility control. The Supabase SDK and privileged key are server-only. Shared server-rendered navigation reads configuration availability without creating an auth client. Credentials-absent builds retain static public routes and show an unavailable account state.

Each request uses its own Supabase SSR client. Session cookies contain provider access and refresh tokens with HttpOnly, SameSite=Lax and Secure on HTTPS. A narrow Next.js Proxy matches `/account` GETs with session cookies and handles refresh. Protected pages and operations verify identity through Supabase Auth independently. Private routes and redirects use no-store and noindex. Account forms send only the origin as referrer so native form submissions can satisfy the POST origin check. The OAuth callback uses no-referrer to keep its authorization code private. The existing service worker continues to allowlist public calculator navigations and hashed static assets.

Email signup and recovery use one-time codes entered in a form. Google sign-in uses the provider PKCE code exchange, a short-lived same-site continuation cookie and exact callback handling. Mutation origin checks use the configured site origin. A calculator can stage its versioned draft in session storage before navigating to sign-in. The allowlisted return URL carries a route and a resume flag only. A same-tab return validates and consumes the staged draft, while the normal guest save remains in local storage.

Account deletion uses verified current identity, an email code, exact typed confirmation and a fresh provider proof for the same user. A narrowly used server client calls the provider deletion operation. Database foreign keys remove associated active records. Ordinary database traffic uses RLS and user credentials. The account page establishes identity and lifecycle controls, with cloud CRUD and the dashboard gated for Phase 5.
# Phase 4.1 catalog boundary

The equipment feature separates strict public schemas, starter specifications, version merging and preset application. The public read endpoint has no account session. The existing calculator adapter remains the only bridge to the engine, and PDF/JSON/share use its report and input snapshot. See [catalog and publishing design](EQUIPMENT-CATALOG.md).

## Phase 6 administration

The `/admin` route verifies the user and uses narrowly scoped PostgreSQL RPCs for administrator data. Equipment publishing writes a public catalog projection and optional editorial page in the same transaction as the immutable revision. Neither administrator components nor RPC clients are imported by public calculators.
