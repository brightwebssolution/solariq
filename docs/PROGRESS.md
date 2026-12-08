# SolarIQ development handover

**8 December 2026 · Phase 2 complete. Phase 3 awaits explicit approval.** The Phase 0 proposals approved by the owner are recorded in [DECISIONS.md](DECISIONS.md). [TASKS.md](TASKS.md) remains the source of phase gates.

## Implemented foundation

- Initialized the authorized Git root on `main`. The approved Phase 1 commit contains the pinned dependency lockfile. Further commits, remotes, deployments and external provisioning require separate authorization.
- Added the Next.js App Router public shell and feature boundaries. The root route gives useful server-rendered product copy. The shell has semantic landmarks, a keyboard skip link, system light/dark themes, visible focus, and fluid mobile-first spacing.
- Added strict TypeScript, Tailwind 4, ESLint, Prettier, unit tests, production-shell browser tests and a least-privilege GitHub Actions workflow. Empty directories for later modules can be introduced with their first implementation.
- The site origin is optional and validated. The app emits `noindex` for the unconfigured shell and uses an explicit HTTPS origin for the canonical URL. Public startup and build use no Supabase configuration.
- The approved architecture uses a framework-independent, deterministic energy engine and versioned assumptions. Saved systems will use one authoritative configuration snapshot with embedded appliance settings. Database authorization and RLS belong to the approved auth and data phase.

## Project structure and changed files

```text
solariq/
  .github/workflows/quality.yml
  src/
    app/
      layout.tsx
      globals.css
      (public)/
        layout.tsx
        page.tsx
    components/layout/site-shell.tsx
    config/
      site.ts
      site.test.ts
  tests/smoke/shell.spec.ts
  docs/
    ARCHITECTURE.md
    DATABASE-SCHEMA.md
    DECISIONS.md
    PHASE-0.md
    PROGRESS.md
    TASKS.md
  .env.example
  .gitattributes
  .gitignore
  .node-version
  .npmrc
  .prettierrc.json
  README.md
  eslint.config.mjs
  next.config.ts
  package.json
  playwright.config.ts
  pnpm-lock.yaml
  postcss.config.mjs
  tsconfig.json
  vitest.config.mjs
```

The tree lists files created or updated during Phase 1. Other starter specifications and the repository skill remain in the workspace.

## Installed versions

| Group | Exact versions |
| --- | --- |
| Toolchain | Node.js 24.23.0, pnpm 10.34.9 |
| App | Next.js 16.5.1, React 19.3.1, React DOM 19.3.1, Zod 4.6.7 |
| Styling and types | Tailwind CSS and `@tailwindcss/postcss` 4.3.5, PostCSS 8.5.34, TypeScript 6.0.3, `@types/node` 24.19.4, `@types/react` 19.3.3, `@types/react-dom` 19.3.0 |
| Lint and formatting | ESLint 10.16.0, `@eslint/js` 10.0.1, `@next/eslint-plugin-next` 16.5.1, `typescript-eslint` 8.75.0, Prettier 3.10.2 |
| Tests | Vitest 5.1.2, Vite 8.4.1, `@playwright/test` 1.65.2, `@axe-core/playwright` 4.14.1 |
| Secret scan | Gitleaks 8.30.1 |

[The lockfile](../pnpm-lock.yaml) includes the exact transitive resolutions and checksums. ESLint 10 stays supported while the full Next lint preset has dependencies with ESLint 9 peer ranges. The config uses the official Next and TypeScript lint rules and keeps peer validation strict.

## Verification

| Check | Result |
| --- | --- |
| `pnpm install --no-frozen-lockfile` | Passed with strict engines and peers. |
| `pnpm install --frozen-lockfile --offline` | Passed in an empty verification directory using the same manifest and lockfile, with 189 packages restored from the local store. |
| `pnpm audit --audit-level high` | Passed. The npm advisory service reported no known vulnerabilities. |
| `pnpm test` | Passed. 15 tests cover site-origin validation and safe error messages. |
| `pnpm lint`, `pnpm format:check` and `pnpm typecheck` | Passed. ESLint reported zero warnings, Prettier accepted all checked files, and strict TypeScript completed with no errors. |
| `pnpm build` | Passed with Supabase variables unset. Next.js prerendered the public home route. |
| `pnpm test:smoke` | Passed, 3 Chromium 159.0.8154.6 tests in 13.7 seconds. Covered HTTP metadata and headers, both color schemes, keyboard skip focus, axe smoke and reflow at 320, 375, 768, 1024 and 1440 CSS px. |
| `gitleaks dir --redact` | Passed on a snapshot of candidate repository files. No leaks reported. |

The first Chromium run timed out while Playwright created its page fixture. The final run used a 60-second test timeout and completed the same assertions in isolation.

## Security and performance considerations

The shell sets framing, MIME-sniffing, referrer and permissions headers, suppresses the framework identification header, and validates configuration without echoing invalid values. The future authenticated surfaces require server authorization, RLS, session and CSRF protection, rate limits, and private cache tests. Test the static-compatible public CSP before enforcement and configure HSTS at the approved HTTPS boundary.

The public route uses system fonts and CSS themes without third-party scripts or heavy optional features. The eight unique script files referenced by the production HTML total 180,158 bytes when gzip-compressed individually. The unconfigured build emits noindex and has no canonical link. The script count is a build artifact measurement. The release targets remain field p75 LCP ≤2.5 s, INP ≤200 ms and CLS ≤0.1, with a 95+ Lighthouse mobile lab target where practical. Representative Android devices, the minimum supported browser versions, a full accessibility review, Lighthouse and field metrics remain later verification work.

## Phase 1 carry-forward into Phase 2

- Phase 2 authorization resolved P0-03. The implemented calculation rules, bounds and fixture evidence are recorded below and in the calculation specification.
- The authorized engine work and its verification are summarized below.
- Before later gates, resolve sharing scope, sourced catalog data, auth/data and hosting decisions. The GitHub workflow requires an authorized remote for its first hosted run. Host plan, Supabase region, SMTP, retention, AI, subscriptions and advanced offline work remain deferred.

## Phase 2 · Energy engine

The contract and assumptions are version 1.0.0. The engine validates JSON inputs and handles runtime, solar, simulation, sizing and named scenario comparison. It exposes domain results for reuse in the browser and on the server. Approval and model decisions are recorded in [DECISIONS.md](DECISIONS.md). [CALCULATION-SPEC.md](CALCULATION-SPEC.md) documents the energy boundaries, worked examples, configurable defaults, limits and tolerances.

### Changed files and module structure

```text
src/core/energy/
  index.ts                 Calculation and comparison entry points
  defaults.ts              Versions, defaults, bounds and tolerances
  units.ts                 Unit conversion and clock windows
  types.ts                 Issues, warnings and event states
  validation.ts            Bounded requests and resolved assumptions
  battery.ts               Capacity, operating floor and available energy
  appliances.ts            Quantity, duty, demand and schedules
  inverter.ts              AC/DC conversion, overhead and compatibility
  solar.ts                 Rated, measured and daily-energy modes
  runtime.ts               Battery-only runtime
  charging.ts              Capped energy transfer and step events
  simulation.ts            Interval integration and ledgers
  sizing.ts                Battery, solar and inverter requirements
  fixtures.test.ts         Golden math and scenario replay
  simulation.test.ts       Timing, energy conservation and stress fixtures
  validation.test.ts       Invalid input and resource bounds
```

Phase 2 also updated `ARCHITECTURE.md`, `CALCULATION-SPEC.md`, `DECISIONS.md`, `TESTING-STRATEGY.md`, `TASKS.md` and this handover. The approved local Phase 1 snapshot is `409664a` on `main`, with the pinned lockfile. Phase 2 changes are unstaged and uncommitted. External Git remotes, deployments and provisioning remain subject to authorization.

### Verification

| Command or verification | Observed result |
| --- | --- |
| `pnpm format:check` and `pnpm lint` | Passed. The pinned manifest and lint configuration stayed unchanged. Installed TypeScript ESLint 8.75.0 declares support for ESLint 10 and TypeScript 6.0.3. |
| `pnpm typecheck` | Passed with strict TypeScript. |
| `pnpm test` | 115 passed, including 100 engine tests and 15 foundation tests. One earlier aggregate property test exceeded Vitest's per-test timeout. The identical fixed-seed cases and assertions now run as 48 independently reported tests. |
| Interval and daily energy balances | Passed the approved fixtures, all 48 generated cases over 1-, 5-, 16- and 60-minute grids, and an additional high-scale case. The tests check storage, bus and appliance balances and bounds. |
| `pnpm build` | Passed with Supabase variables removed. The home route prerendered. |
| `pnpm test:smoke --workers=1 --retries=0 --repeat-each=2 --reporter=list` | All 6 Chromium checks passed in 17.0 s across two passes, with no retries. |
| `pnpm audit --audit-level high` | npm reported no known vulnerabilities with the existing lockfile. |

The Phase 1 timeout happened while Playwright created a page fixture, before a page assertion. Five fresh Chromium processes in Phase 2 reached page-ready in 419–572 ms with the browser benchmark finished first. The timeout did not recur in those probes or either smoke pass. Concurrent browser work was present during the original timeout, but the diagnostics do not establish its cause. Keep shell verification isolated from benchmark runs and capture browser launch diagnostics if the timeout recurs.

### Browser performance

Measured the minified, standalone engine bundle in headless Chromium 159.0.8154.6 on Windows with an Intel Core i5-4200U and 4 logical CPUs. The viewport was 360 CSS pixels with 4× Chrome DevTools CPU throttling. Timings include validation and result allocation after eight warm-up calls, and exclude JSON serialization and rendering. Each case's serialized result was also measured separately.

| Workload | Runs | Median | p95 | Result bytes |
| --- | ---: | ---: | ---: | ---: |
| Battery runtime, 12 loads | 100 | 0.8 ms | 2.4 ms | 3,302 |
| Five-minute simulation, 12 scheduled loads | 40 | 6.7 ms | 10.5 ms | 172,562 |
| One-minute stress simulation, 100 loads with 12 windows each and 1,440 solar samples | 20 | 85.1 ms | 107.9 ms | 935,701 |

The isolated engine bundle measured 28,180 bytes gzip. The public shell still references eight scripts totaling 180,158 bytes gzip on the same build measurement method. The engine is outside the shell import path. These are local lab measurements. A populated calculator route and representative Android hardware need separate Phase 3 measurements, especially for fine-resolution stress cases.

### Security, limitations and Phase 3

Inputs have field-level and traversal bounds. Simulations expose at most 1,440 interval records per scenario and comparison accepts at most three scenarios. Version and boundary errors return structured data. Reuse versioned calculation outputs for local results, charts and reports, and bound share-link or request bytes before decoding external payloads.

Daily solar totals require an explicitly selected profile for simulated hourly behavior. Battery-side solar readings alone cannot establish shared-bus supply. Proportional partial service models energy accounting, and equipment-specific restart behavior, wiring, MPPT/BMS compatibility and multi-day autonomy remain outside the v1 model. Verify launch-time CSP/HSTS, hosted CI, cross-browser coverage, Lighthouse and field CWV at their existing gates.

After explicit Phase 3 approval, build the public runtime, solar, combined and sizing routes over the core contracts. Render warnings and named scenarios with accessible forms and text alternatives. Load essential calculator assets before signaling offline readiness, keep PDF and advanced charts lazy, and measure initial route assets and stress responsiveness. Resolve the share-link and catalog-source decisions before public workflows ship.
