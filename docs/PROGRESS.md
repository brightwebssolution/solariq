# SolarIQ development handover

**15 December 2026 · Phase 5 published to GitHub. Phase 6 is at the owner approval checkpoint.** [TASKS.md](TASKS.md) records phase gates. [DECISIONS.md](DECISIONS.md) records approved project decisions.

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

Phase 2 also updated `ARCHITECTURE.md`, `CALCULATION-SPEC.md`, `DECISIONS.md`, `TESTING-STRATEGY.md`, `TASKS.md` and this handover. The approved local Phase 1 snapshot is `409664a` on `main`, with the pinned lockfile. Phase 2 was committed locally with approval as `1276c92` before Phase 3 began. External Git remotes, deployments and provisioning remain subject to authorization.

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

## Phase 3 · Public MVP

Phase 3 adds a guest experience over engine and assumptions versions 1.0.0. The engine is unchanged from local commit `1276c92`. Public runtime, solar generation, combined simulation, sizing and comparison run locally after page load. The production build works with Supabase configuration absent.

### Public routes and workflows

| Route | Implemented workflow |
| --- | --- |
| `/` | Server-rendered homepage, primary calculator links, product and methodology copy, use cases, FAQ and Bright Webs attribution |
| `/battery-runtime-calculator` | Wh or V/Ah, mixed AC/DC loads, battery-side demand, usable energy, losses, warnings and documented efficiency scenarios |
| `/solar-panel-calculator` | Rated array, measured power and known daily generation with explicit measurement boundaries and units |
| `/solar-battery-calculator` | Shared-bus model and measured or illustrative profiles, battery-only estimate, events, full-day ledger, lazy SVG charts and a paginated numeric table |
| `/solar-system-sizing` | Scheduled load energy, backup duration, battery and array estimates, continuous inverter output and surge considerations |
| `/compare` | Two systems under the same load assumptions, changed inputs, output differences and equipment warnings |
| `/appliance-wattage-guide` | Searchable catalog and measurement guidance |
| `/how-it-works`, `/about` | Methodology, intended audience and product boundaries |
| `/contact`, `/privacy`, `/terms` | Informational contact and policy pages pending publication review |
| `/share` | Dedicated non-indexable configuration preview and validated import |
| Unmatched paths | Real HTTP 404 with navigation back to the tools |

The catalog contains 14 versioned entries. Philips model 046677455507 and UniFi U6 Lite have direct manufacturer references. Illustrative wattages and duty cycles are labeled and editable. Keep the manufacturer and U.S. Department of Energy measurement links with their associated data. The catalog requires publication review before launch.

The header, footer and favicon use the SolarIQ solar-panel and sun mark. Open Graph and Twitter use a branded 1200 × 630 PNG with an illustrative energy profile when the site origin is configured. The editable SVG and PNG are included in the workspace.

### Source tree and changes

```text
public/
  brand/solariq-social.png      Social preview for configured public routes
  fonts/                        OFL Noto Sans report font and license
  solariq-offline.js            Route-scoped service worker
src/
  app/
    (public)/                   Home, five calculator routes, static editorial,
                                sharing, public layout and error boundary
    globals.css, layout.tsx     Light/dark system and root metadata
    icon.svg                    SolarIQ browser icon
    not-found.tsx               Navigation from genuine 404 responses
    robots.ts, sitemap.ts       Release-gated search directives
  components/layout/            Shell, menus, theme, editorial and energy SVGs
  config/                      Existing validated site settings
  content/brand/                Editable social card artwork
  content/public-pages.ts       Editorial copy, explanations, examples and metadata
  core/energy/                  Phase 2 engine at local commit 1276c92
  features/
    appliances/                 Versioned catalog, guide and picker
    calculators/                Drafts, fields, results, engine adapter, chart,
                                offline, local saves, sharing and export data
    reports/create-pdf.ts        Deferred client PDF composition
  lib/seo/public-metadata.ts    Canonical, social and robots metadata
tests/smoke/                    Extended shell and new public workflow suites
```

The root changes are `.env.example`, `eslint.config.mjs`, `next.config.ts`, `package.json`, `playwright.config.ts` and `pnpm-lock.yaml`. Documentation changes include architecture, decisions, design system, SEO, testing, progress and task gates. Exact source paths are in the Phase 3 working-tree inventory. `jspdf@4.2.1` is the only new runtime dependency. It provides printable text reports and is requested on download. The vendored Noto Sans font is loaded with the report. Both the npm package and the font license were checked.

### Local data, CSP and offline boundary

Version-1 saves use one browser slot per calculator and can preserve appliance labels on that device. Shared fragments and JSON exports use a bounded public field set with private labels removed. Links accept up to 12,000 encoded characters and 8,192 decoded bytes. The validated JSON fallback accepts up to 512 KiB. Malformed data is rejected before engine execution. The production app enforces the approved baseline framing, form, base URI, object and worker restrictions. A stricter script/style candidate runs in report-only mode to account for Next inline bootstrap. Production script policy and HTTPS HSTS need release review.

Offline preparation is explicit and scoped to the current calculator. The worker checks the route and versioned asset set before acknowledging readiness, and evicts stale caches. A prepared route can reload, calculate, save locally and create a share link after network loss. Opening a separate shared route and the first chart or PDF request can require a connection. Browser cache eviction, restricted storage or private browsing can affect availability.

### Automated verification

Formatting, lint, strict TypeScript, production build and all 123 unit tests passed. These include the unchanged engine fixtures and conservation checks. The production variants were built with Supabase settings absent. A frozen offline install restored 212 packages with strict engine and peer checks. The package manager kept the optional core-js install script disabled.

The final browser evidence across runs records 31 passing smoke checks and 5 scoped skips. Chromium passed 12 checks, Firefox passed 9, and WebKit passed 10. The PDF and offline lifecycle cases run on Chromium. An earlier Windows Firefox run timed out in the runtime workflow, which passed on rerun. The calculated-form axe scan repeatedly crashed inside the Windows headless Firefox worker. The suite skips that one case on that platform. A standalone context passed the full calculated-form scan on the same build with 23 applicable rules and zero violations. Chromium and WebKit also passed the full calculated-form scan. Firefox passed both shell scans. The Windows headless WebKit skip-link check uses explicit focus and verifies Enter activation. Chromium and Firefox exercise native Tab traversal. The mobile layout verification uses emulation. Physical Android and assistive-technology checks remain release work.

### SEO, security and export evidence

The unconfigured production build serves unique titles and descriptions, server-rendered copy, a custom 404 with HTTP status 404, restrictive robots rules and an empty sitemap. The reserved `https://solariq.example` build verified canonical and Open Graph URLs and social image tags for all 12 approved public pages, structured breadcrumbs on the five calculator pages, 12 sitemap URLs and the configured robots policy. A preview build with the indexing flag present stayed non-indexable. `/share` remains noindex and outside the sitemap. All builds were local.

The published advisory scan reported no known vulnerabilities and Gitleaks found no secrets in the candidate files. The local browser captures recorded no enforced CSP violations. Report-only directives flagged the framework's inline or dynamic script activity. The existing framing, MIME, referrer and permissions headers remained present.

Chromium verified a real PDF and configuration download. The exported fixture covered 41 loads, a long appliance label and two report pages. Both rendered pages were inspected. Text extraction confirmed the final appliance and the sample `Ẹ̀kọ́ Café façade`. The full form documentation explains versioned assumptions and planning limits.

### Browser JavaScript and interaction measurements

The lab used Chromium 159.0.8154.6 in a clean Pixel 7 context per route, a 360 CSS px viewport and 4× CPU throttling on a Windows Intel Core i5-4200U. Figures sum first-party requested scripts compressed individually with gzip. Phase 2 reported 180,158 gzip bytes from initial HTML script tags and 28,180 for the isolated engine bundle.

| Route | Initial JavaScript gzip bytes | Deferred calculation gzip bytes | Cold result after Calculate |
| --- | ---: | ---: | ---: |
| `/` | 141,855 | — | — |
| `/battery-runtime-calculator` | 156,369 | 40,080 | 428 ms |
| `/solar-panel-calculator` | 156,369 | 40,080 | 475 ms |
| `/solar-battery-calculator` | 156,369 | 40,080 | 441 ms |
| `/solar-system-sizing` | 156,369 | 40,080 | 340 ms |
| `/compare` | 156,369 | 40,080 | 671 ms |
| `/appliance-wattage-guide` | 144,207 | — | — |
| `/how-it-works` | 144,207 | — | — |
| `/about` | 144,207 | — | — |
| `/contact` | 144,207 | — | — |
| `/privacy` | 144,207 | — | — |
| `/terms` | 144,207 | — | — |
| `/share` | 144,016 | — | — |

Every route fits the 190,000-byte home and editorial and 200,000-byte calculator budgets. The first chart added 1,320 gzip bytes and rendered after 139 ms. PDF added 136,263 gzip bytes of JavaScript and 286,289 gzip bytes of font. Restoring and rendering the stress configuration of 100 loads, 12 windows per load and 1,440 solar samples finished after 1,060 ms. Individual click timings include asynchronous loading, calculation and rendering.

### Lighthouse mobile laboratory audits

Lighthouse 13.7.0 ran its mobile preset with simulated throttling on the local noindex build. It flagged the host CPU as slower than the reference. Lighthouse navigation estimates LCP, CLS and blocking time. Field CWV and INP require separate evidence.

| Route | Performance | Accessibility | Best practices | SEO | LCP | CLS | Total blocking time |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `/` | 81 | 100 | 96 | 66 | 1.19 s | 0.000 | 789 ms |
| `/battery-runtime-calculator` | 83 | 100 | 96 | 66 | 1.13 s | 0.000 | 693 ms |
| `/solar-battery-calculator` | 80 | 100 | 96 | 66 | 1.35 s | 0.000 | 872 ms |

The performance scores remain below the 95+ development target. The lab traces attribute substantial blocking time to initial framework execution and hydration. Intentional noindex lowers preview SEO scores. The CSP candidate generates report-only diagnostics. Profile these paths and the stress case on supported physical devices during release QA.

### Phase 4 proposal for approval

1. Confirm the Phase 4 schema scope, owned configuration snapshot, operations, retention and deletion rules with the owner. Keep history, reporting and dashboards at their approved gates.
2. Prepare reviewed, non-destructive migrations and generated database types in an isolated local test environment. Add constraints, least-privilege grants, row-level security and same-owner relationship checks.
3. Implement server-managed session verification and the approved Google and email sign-in and recovery flows. Verify callback validation, session rotation, cookie settings, rate limits, private cache boundaries and logout.
4. Exercise anonymous, owner and second-user read/write/delete and cross-owner reference denials. Preserve guest calculator and offline behavior and require consent before any future guest-to-account import.
5. Present migration and rollback notes, isolation evidence and outstanding provider decisions for approval. Hosted Supabase, OAuth and SMTP configuration require separate authorization.

The release dependencies remain canonical domain and publication approval, contact and legal review, final CSP/HSTS, supported-device and assistive-technology testing, hosted CI and field performance evidence.

Git stayed local on `main`. The approved Phase 2 commit is `1276c92`. The Phase 3 working tree is unstaged and its exact file inventory and representative screenshots are in the local verification evidence.

## Phase 4 · Authentication and owned data

The approved Phase 3 snapshot was committed as `6557098` after matching all 62 paths to the handover inventory and passing the staged secret scan. The authorized push was verified against `origin/main`. Phase 4 work remains unstaged in the working tree.

### Routes and architecture

The existing public route inventory and non-indexable share page are unchanged. Accounts add `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, `/auth/callback` and protected `/account`. Account forms and server-side provider integration live under `src/features/authentication` and `src/lib/supabase`. The only Proxy matcher is the account path. [Architecture](ARCHITECTURE.md) and [deployment runbook](DEPLOYMENT.md) describe the boundaries and external setup.

The only new app dependencies are pinned `@supabase/ssr@0.12.7`, its compatible `@supabase/supabase-js@2.120.0` peer and `server-only@0.0.1`. The latter enforces the server module boundary. The client account forms use the existing React and Next.js modules. The public tools remain guest-first.

### Database evidence

`20261208000100_owned_data.sql` applied to a disposable PostgreSQL 16.16 database. Nine direct PostgREST 16.7 tests passed with two signed fixture users and an anonymous client. Each of the five tables denied anonymous reads and writes and denied cross-owner access. The test also verified owner writes, ownership-change rejection, cross-owner report reference rejection, invalid and expired tokens, and oversized or malformed configuration envelopes. The rollback-wrapped SQL fixture verified account deletion cascades and preservation of the other user's records in all five tables. The native Data API fixture supplied the Auth identity rows separately from live provider authentication.

### Phase 3 performance findings

The Phase 3 Lighthouse artifacts reported 693–872 ms of total blocking time, with the slower host warning and long tasks attributed to initial framework execution and hydration. The original 1.06-second restore was a cold interaction rather than a JSON parsing benchmark. In the repeated baseline trace with the same 360 px Pixel 7 context and 4× CPU setting, the restore took 1,372 ms. JSON parsing took 1.5 ms. Two module fetches started at 17–19 ms and the dependent calculation chunk waited until 382 ms. Four main-thread tasks took 111–433 ms each. This trace captures module transfer and main-thread work, with calculation validation and result rendering both in the interaction.

Phase 4 starts the independent transfer and calculation module imports together on explicit restore. Core validation, version checks, numerical semantics and tabular output remain in place. Physical-device performance and field Core Web Vitals are release evidence.

### Phase 4 browser measurements

The Phase 4 production build used the same 360 px mobile context and 4× CPU setting as the Phase 3 JavaScript measurements above. Calculator initialization grew by 236 gzip bytes. Home, editorial routes and share used the same measured bytes. Deferred calculation, chart, PDF and PDF font sizes also matched the Phase 3 measurements. Interaction timings are individual test runs on the development host.

| Route | Phase 3 initial gzip bytes | Phase 4 initial gzip bytes | Phase 3 result | Phase 4 result |
| --- | ---: | ---: | ---: | ---: |
| `/` | 141,855 | 141,855 | — | — |
| `/battery-runtime-calculator` | 156,369 | 156,605 | 428 ms | 300 ms |
| `/solar-panel-calculator` | 156,369 | 156,605 | 475 ms | 225 ms |
| `/solar-battery-calculator` | 156,369 | 156,605 | 441 ms | 400 ms |
| `/solar-system-sizing` | 156,369 | 156,605 | 340 ms | 287 ms |
| `/compare` | 156,369 | 156,605 | 671 ms | 357 ms |
| `/appliance-wattage-guide`, `/how-it-works`, `/about`, `/contact`, `/privacy`, `/terms` | 144,207 each | 144,207 each | — | — |
| `/share` | 144,016 | 144,016 | — | — |

The maximum supported guest restore rendered in 753 ms, compared with 1,372 ms in the targeted baseline trace and 1,060 ms in the original Phase 3 run. The first chart took 191 ms versus 139 ms in Phase 3. All audited public routes stayed within the initial JavaScript budgets. The browser run recorded zero enforced CSP violations. The candidate CSP still produced report-only script diagnostics.

Lighthouse 13.7.0 mobile reported the results below. It again flagged the host CPU and also reported a cache-clearing timeout on the battery runtime route. Local fixture work overlapped with the audits. The measured blocking times and score drops warrant a repeat on an idle host and supported devices before release. The preview stayed noindex and its Lighthouse SEO score was 66 on each route.

| Route | Phase 3 performance | Phase 4 performance | Phase 3 LCP | Phase 4 LCP | Phase 3 TBT | Phase 4 TBT |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `/` | 81 | 74 | 1.19 s | 1.16 s | 789 ms | 1,506 ms |
| `/battery-runtime-calculator` | 83 | 71 | 1.13 s | 0.83 s | 693 ms | 2,733 ms |
| `/solar-battery-calculator` | 80 | 77 | 1.35 s | 0.81 s | 872 ms | 1,160 ms |

All three Phase 4 routes measured zero CLS and scored 100 for accessibility and 96 for best practices. These are local lab results. Field Core Web Vitals, including INP, are pending.

### Build, security and browser verification

Formatting, lint, TypeScript and the production build passed. Vitest passed all 130 tests in seven suites. The high-severity dependency audit reported no known vulnerabilities. Gitleaks passed against a copy of the tracked and nonignored source files. An initial generic-key detection matched a fixed test user UUID in the cascade fixture. The SQL now uses its existing declared fixture identifier for both deletion and assertions. A separate scan of 23 emitted browser scripts from the configured build found no privileged module or credential markers.

The unauthenticated production browser matrix recorded 33 passes, 11 scoped skips and one Firefox shell timeout involving the Windows headless compositor. An isolated retry inside the sandbox crashed opening an empty tab. Outside the sandbox, the targeted Firefox production shell test passed on the same machine. The standalone local preview check also focused the skip link first, fit a 320 px viewport and reported zero axe violations. Chromium and WebKit passed the applicable shell and calculated-form accessibility tests. The account entry smoke checks passed in all three browsers with Supabase unset. The configured account tests use a live local Auth instance and a mail capture service.

Both configured Chromium production scenarios passed against Supabase Auth 2.199.0, disposable PostgreSQL 16.16 and loopback SMTP capture. The Windows fixture used the standard Go listener in place of the upstream Unix-specific socket option. The tests covered anonymous and malformed-cookie access, safe callback failure, 320 px reflow, keyboard password controls, axe, email registration and verification, resuming the guest setup, private cache exclusion, logout, password recovery, reauthentication and verified hard deletion. A final database assertion confirmed removal of the Auth row. The disposable services were stopped after the tests.

### Session safety and account continuity

The account Proxy refreshes Supabase's cookie session only on `/account`. The protected page and mutations independently verify the user with Supabase Auth. Account responses use private no-store caching and noindex headers. Account forms use a strict origin-only referrer policy to preserve origin validation on native form submission. The OAuth callback uses no-referrer and exchanges the PKCE code server-side. Confirmation and recovery use explicit verification codes. The privileged client is server-only, confined to deletion after fresh identity proof. The provider performs hard deletion and PostgreSQL cascades remove the owner's related rows. The [database schema](DATABASE-SCHEMA.md) and [threat model](THREAT-MODEL.md) cover grant boundaries, the data model, retention and provider controls.

The calculator stores a one-time continuation in the current tab's session storage and opens the account flow only after explicit user action. The calculator revalidates the configuration on return. Account entry does not upload local guest data. The existing guest storage, share, export and offline pathways remain independently available.

### Phase 4 file inventory

| Area | Files |
| --- | --- |
| Account UI and routes | `src/app/(account)/` for the account layout, styles, and six pages, and `src/app/auth/callback/route.ts` |
| Authentication services | `src/features/authentication/{actions.ts,auth-form.tsx,auth-page.tsx,config.ts,policy.ts,policy.test.ts}`, `src/lib/supabase/{server.ts,privileged.ts}`, and `src/proxy.ts` |
| Configuration validation | `src/features/account/{snapshot.ts,snapshot.test.ts}` |
| Guest UI and continuity | `src/components/layout/site-shell.tsx`, `src/content/public-pages.ts`, and `src/features/calculators/{calculator-page.tsx,calculator.tsx,share-actions.tsx}` |
| Database and mail | `supabase/config.toml`, `supabase/migrations/20261208000100_owned_data.sql`, and `supabase/templates/{confirmation,magic-link,password-changed,recovery}.html` |
| Verification | `tests/database/{native-prelude.sql,rls.mjs,cascade.sql}` and `tests/smoke/account-{configured,email,unconfigured}.spec.ts` |
| Configuration and dependencies | `.env.example`, `.gitignore`, `next.config.ts`, `package.json`, and `pnpm-lock.yaml` |
| Handover | `README.md`, `SECURITY.md`, and `docs/{ARCHITECTURE,DATABASE-SCHEMA,DECISIONS,DEPLOYMENT,PROGRESS,TASKS,TESTING-STRATEGY,THREAT-MODEL}.md` |

### Remaining release setup and proposed Phase 5

A hosted verification environment needs the Supabase URL and publishable key, a server-side secret key for deletion, the approved redirect URLs, and verified SMTP with the supplied confirmation and recovery templates. Hosted email delivery and Google sign-in remain release blockers. Enable Google after configuring the provider and running the hosted redirect and sign-in checks. The [deployment runbook](DEPLOYMENT.md) lists the variables and provider configuration. Phase 4 is ready for owner review. Phase 5 requires separate approval.

After approval, implement saved systems and personal appliances first, followed by calculation history, reports and settings. Use the authenticated server and RLS paths for every mutation. Keep private results out of shared caches and add cross-owner and retry tests for normal workflows. Offer guest import as a separate, explicit action with a preview, validation and safe duplicate handling.

## Phase 4 review and Phase 4.1 integration

The review confirmed Git `main` and `origin/main` still point to the approved Phase 3 commit `6557098626bcd4f50b66e0cfa450716744c89cdd`. The Phase 4 tree and expanded README were copied to the ignored local checkpoint `.tooling/checkpoints/phase-4-reviewed-source` before Phase 4.1 changes. It contains the 140-file source snapshot, Git baseline, working-tree inventory and SHA-256 manifest. The redacted source secret scan returned no findings. The live local Auth logs document two passing Chromium scenarios and a completed email lifecycle. The nine isolation tests and cascade were rerun against real disposable PostgreSQL/PostgREST with both migrations applied.

Phase 4 remains an uncommitted local foundation. Hosted Google OAuth, SMTP delivery and representative mobile performance remain release gates. Phase 4.1 uses the reviewed inventory, energy rules and publication design in [EQUIPMENT-CATALOG.md](EQUIPMENT-CATALOG.md). Customer equipment requests, administration and the privileged publishing workflow retain their respective approvals in [TASKS.md](TASKS.md).

Phase 4.1 implements 13 Nigeria-market presets, manual overrides, Wh/kWh/V+Ah inputs, explicit AC efficiency scenarios, equipment provenance on transfers and an engine-derived energy ledger. The picker and the catalog data load on disclosure. The default available-energy figure renders on the server, and the calculation module loads when inputs change or the user invokes calculation. The public projection has a separate additive migration.

The checkpoint unit suite reran with 130 passes. The final Phase 4.1 suite passed 134 tests, including the 1,000 Wh golden case and source precedence checks. Formatting, lint and the production build with TypeScript passed. A local PostgreSQL fixture verified both catalog reader roles, write denials and publication constraints. The final guest production matrix recorded 14 Chromium passes and two configured-account skips. Its new offline test opened the picker with the keyboard, applied and modified a preset at a 320 px dark-theme viewport, calculated and restored the saved values. Existing dark-theme axe and PDF/JSON smoke checks also passed. Configured-account results remain in the Phase 4 evidence above.

### Phase 4.1 performance

The mobile Chromium lab used the existing 360 px, 4× CPU harness. Home stayed at 141,855 initial gzip bytes and calculators increased from 156,605 to 157,922 bytes, within the 200,000-byte calculator budget. Editorial pages stayed at 144,207 bytes and share increased from 144,016 to 144,038 bytes. Deferred calculator code measured 40,656 bytes. The PDF, PDF font and chart transfer sizes matched Phase 4.

Cold calculation actions took 623–1,122 ms in the Phase 4.1 run, versus 225–400 ms in Phase 4. The maximum supported restore measured 1,964 ms against the earlier 753 ms sample. Treat the slower interactions as a regression in these samples and verify on a repeatable idle-host setup and representative mobile devices. The harness is a lab measurement of click-to-result time. Field INP, Lighthouse on release hardware and production monitoring remain release work. The browser run recorded zero enforced CSP violations.

Git `main` and the local `origin/main` reference remain at Phase 3. The index is empty. Phase 4 is recoverable from the separate checkpoint and its expanded README is unchanged from that checkpoint. Phase 4.1 is local and ready for owner review, with hosted catalog verification, Google OAuth, SMTP delivery and mobile performance still open. Phase 5 requires separate approval.

## Phase 4.2 · Stabilization and catalog validation

### Configuration restoration

The earlier 753 ms and 1,964 ms results were individual samples. A repeat used the production Phase 4 build reconstructed from a copy of the reviewed checkpoint, the existing Phase 4.1 production build, and the Phase 4.2 production build. Separate fresh Chromium contexts used the same 360 × 800 Pixel 7 emulation, 4× CPU throttling, no network emulation, and the same local fixture. The fixture has 100 appliances, 12 windows per appliance and 1,440 solar readings. The clock starts at the restore click after network idle and stops two animation frames after the first rendered result. Each pair alternated build order and added a separate profiled sample. No build, test suite or Lighthouse audit ran concurrently with the timing harness. This was a shared Windows host with variable scheduling. This protocol measures cold interaction latency after page initialization. It does not measure physical mobile or field INP.

| Production build | Ordinary samples in run order (ms) | Median (ms) | p95 (ms) |
| --- | --- | ---: | ---: |
| Phase 4, initial repeat | 1062, 1930, 2054, 1602, 2175, 869, 1341, 921, 1450, 858 | 1395.5 | 2175 |
| Phase 4.1, before stabilization | 1405, 1454, 1369, 1194, 985, 2257, 804, 1058, 1195, 990 | 1194.5 | 2257 |
| Phase 4, paired stabilization repeat | 1723, 998, 1421, 1597, 1768, 1967, 1964, 623, 1873, 1895 | 1745.5 | 1967 |
| Phase 4.2, after stabilization | 1085, 1989, 1376, 869, 1583, 1932, 1193, 1326, 802, 1110 | 1259.5 | 1989 |

With ten ordinary samples, nearest-rank p95 is the slowest sample and is sensitive to host variance. Phase 4.2 was 486 ms faster at the median and 22 ms slower at p95 than its paired Phase 4 baseline. Compared across rounds with Phase 4.1, the Phase 4.2 median was 65 ms slower and p95 was 268 ms faster. The data does not establish a reproducible 2.6× regression or a return to the original 753 ms sample. Both rounds used Chromium 159.0.8154.6 on an Intel Core i5-4200U. Raw samples and CPU profiles are local under `.tooling/p4-evidence/phase42-before` and `.tooling/p4-evidence/phase42-after`.

The Phase 4.1 profile contained transfer and engine schema interpretation, simulation work, React work and number formatting, with main-thread tasks of 1,189, 167 and 607 ms in that profiled pass. Phase 4.2 still had tasks of 972, 209 and 505 ms. Minified CPU samples and native browser work limited precise attribution. JSON parsing took 1.1–10.6 ms across ordinary samples. The four deferred script requests finished within 32 ms of the Phase 4.1 profile click and within 46 ms in the Phase 4.2 profile. The starter catalog and its API request are behind the equipment disclosure. The transfer module validates historical equipment references independently. The timed interaction starts after initial hydration, and Lighthouse exercises the separate initial-load path. State updates commit the restored draft and report, and the battery preview separately reads the battery fields. The simulation deliberately computes one daily ledger plus a separate battery-only comparison. Its inner loop had also scanned each appliance schedule and recomputed bus demand for every one-minute solar segment. Demand now recomputes only at schedule boundaries, with identical integration steps. The preview reuses the existing number formatter.

An isolated Node 24.23.0 engine check compared the entire result for a 100-appliance, 1,440-step run starting just before midnight. Every returned field matched the Phase 4 engine. In 15 warm samples per engine, median execution fell from 56.4 to 29.3 ms. This isolates engine work from browser rendering and page loading.

Production initial JavaScript measured 141,855 gzip bytes on home, 157,934 for each calculator, 144,207 on editorial pages and 144,036 on share. All are within the existing 190,000-byte home and editorial and 200,000-byte calculator budgets. Deferred calculator code was 40,684 bytes. Chart, PDF and PDF font measured 1,320, 136,263 and 286,289 gzip bytes respectively. Enforced CSP violations were zero. The candidate report-only CSP continued to record inline script diagnostics.

### Equipment provenance and energy transparency

The manufacturer evidence review matched the original 13 rated pairs. The oraimo PowerStation 1000 (OPS-7101U) is the only new starter preset. The itel Nigerian model evidence and oraimo PowerStation 600 sustained-output and variant questions are recorded in [EQUIPMENT-CATALOG.md](EQUIPMENT-CATALOG.md). Starter version 2 preserves version 1 references when restoring saved configurations.

The runtime disclosure shows rated or declared usable capacity, starting stored energy, available battery energy, reserve threshold, retained energy, delivered Wh, conversion losses and idle overhead. The meter uses the actual capacity basis. Conservative, expected and optimistic results describe estimates under user-editable efficiency assumptions. Restoring versions, references and manual overrides relies on the existing validated transfer envelope.

### Proposed Git checkpoints

Local `main` and the local `origin/main` reference remain at `6557098626bcd4f50b66e0cfa450716744c89cdd`. The index is empty. All 140 SHA-256 entries in `.tooling/checkpoints/phase-4-reviewed-source` matched. The working directory contains unstaged Phase 4, 4.1 and 4.2 work.

1. After owner approval, assemble a Phase 4 checkpoint from the verified snapshot in an isolated checkout or index. Match its working-tree inventory and baseline. Include auth routes, Supabase and ownership policy, auth resume, shared shell and documentation from that snapshot. Verify the staged delta and rescan before committing.
2. The ignored `.tooling/p41-scan-0fc79b0a723743bdb5e45b74a64b9278` source copy covered all 150 current candidate paths. Of those, 137 match byte for byte. Its calculator page and calculator component predate the server-rendered default-energy change described in the Phase 4.1 handover. The final Phase 4.1 boundary must include that later calculator trio, including the input-field counterpart, and the accepted documentation. Review those mixed files and the Phase 4.1 build evidence in the isolated checkout before approving a separate commit. The Phase 4.1 commit would contain the equipment picker, starter v1, publication migration and read boundary, energy ledger UI, transfer additions and associated tests. If the exact boundary remains uncertain after review, combine Phase 4.1 and 4.2 in a single integration commit after the verified Phase 4 checkpoint.
3. A separate Phase 4.2 checkpoint can then cover the simulation optimization and midnight fixture, accessibility and restore coverage, starter v2 and handover. Exclude local environments, ignored snapshots, lab traces, generated test artifacts and workspace-only changes from candidate commits. Review pre-existing edits to shared docs and `AGENTS.md` with the owner before staging.

No Git write, deployment or hosted provisioning was performed. Hosted Google OAuth, SMTP delivery, hosted catalog publication verification, physical mobile performance and field Core Web Vitals remain outstanding. Phase 5 requires explicit owner approval.

### Phase 4.2 verification results

The final guest production build, lint, typecheck and formatting passed. The unit suite passed 136 tests across eight files, including calculation, catalog and transfer fixtures. A separate parity check matched the complete stress simulation result to the Phase 4 engine. The disposable PostgreSQL and PostgREST fixture passed nine isolation tests, catalog publication read/write restrictions and cascade ownership checks.

Chromium passed 15 guest browser tests with two configured-account tests skipped. WebKit passed 12 with five skips. Firefox passed ten, skipped six, and failed the new expanded energy-breakdown axe scan because the page crashed during `AxeBuilder.analyze` on the Windows software compositor. The prior Phase 4 native Firefox check passed its shell and axe smoke, but does not cover this expanded breakdown. Offline preset selection, manual override, reload and restoration passed in Chromium. JSON and PDF export/import, sharing and guest save coverage passed where supported. Keyboard, touch emulation and 320–360 px layouts were exercised. No physical mobile device was tested.

The configured local authentication fixture passed the anonymous privacy check but timed out awaiting the sign-out confirmation in its email lifecycle. The earlier Phase 4 lifecycle passed. The Phase 4.2 retry result is recorded separately below. Hosted Google OAuth, SMTP and catalog verification still need the authorized external configuration.

Lighthouse 13.7.0 mobile simulation measured home performance 78, runtime 74 and simulation 86. Accessibility scored 100 on each, best practices 96, SEO 66 on the noindex preview, and CLS zero. LCP was 1,342 ms, 840 ms and 1,015 ms respectively. Total blocking time was 1,022 ms, 1,546 ms and 551 ms. The host was flagged as slower than Lighthouse's reference CPU. These are lab results and fall short of the 95+ development target. The initial multi-route runner stalled after writing the home report, so the two calculator routes were rerun with bounded cleanup.

The current candidate tree and three-commit Git history passed redacted Gitleaks scans. The registry dependency audit reported no known vulnerabilities. The Phase 4 source checkpoint's 140 manifest hashes matched. The index remains empty.


The isolated configured-auth retry passed both Chromium scenarios, including registration, recovery, sign-out, guest resume and deletion against disposable local Auth and SMTP capture. The initial overlapping run's sign-out timeout remains recorded above.

## Phase 5 · Personal energy workspace

The Phase 4 checkpoint `ea9c396` and the combined Phase 4.1 and 4.2 checkpoint `8c08dc0` were pushed to `origin/main` with owner approval. The existing equipment-provenance instruction in `AGENTS.md` remains a separate edit.

Verified users can save calculator inputs as calculations or plans, filter and search their saves, rename or duplicate them, and confirm deletion. Reopening an editable save restores the saved inputs and waits for Calculate. Share links and exported JSON continue to use the public transfer contract. Older engine-only records expose their original inputs for download. Guest imports require an explicit selection and retain browser copies. Private equipment can carry pinned catalog ratings alongside overridden ratings. Requests are accepted from the catalog entry point and shown only to their signed-in owners. Account settings retain the existing recovery and deletion flows.

### Phase 5 verification

The production build, TypeScript, ESLint and 139 unit tests passed. The disposable PostgreSQL migration and workspace SQL assertions passed, along with all nine legacy PostgREST authorization checks. The redacted candidate secret scan passed after replacing a fixture UUID literal with a lookup of the disposable row.

The isolated guest Chromium log recorded 15 passing tests and two configured-account skips. This includes offline reload, share and file import, PDF export, keyboard navigation, mobile-width layouts and axe checks. The configured Chromium run verified anonymous redirection, consent-based import, duplicate prevention, reopening and explicit recalculation, personal equipment creation, request submission and sign-out. The initial combined lifecycle test timed out on a password recovery notice. The serial retry passed both configured Chromium scenarios after waiting for the recovery routes to load before entering credentials. It covered recovery and account deletion against disposable local services. Hosted provider behavior, physical devices and the deferred wider browser matrix remain outside these local results.

The configured production HTML referenced 197,977 gzip bytes on each calculator, 181,574 on home, 183,926 on the editorial sample and 183,783 on share. All sampled entries fit the current budgets. These figures measure generated HTML script references and do not constitute a new restoration or Lighthouse benchmark.

The owner approved Phase 5 and checkpoint `1c89843` was pushed to `origin/main`. The separate AGENTS.md change remains intact. No deployment or hosted migration was performed.

## Phase 6 administration

Phase 6 started from the verified Phase 5 checkpoint `1c89843`, which matched `origin/main`. The separate AGENTS.md edit was preserved. Administration now includes protected overview and support modules, taxonomy, model workflow, publication history, request review, editorial content, audit and intake settings. AAL2 administrators can restrict and restore workspace access and attach authorized PNG images to drafts. Hosted MFA remains open. Phase 6 changes are uncommitted.

### Phase 6 verification

- The production build, standalone TypeScript, ESLint, formatting for changed source files and all 141 unit tests passed. The registry dependency audit found no known vulnerabilities. The redacted candidate secret scan found no leaks.
- The disposable PostgreSQL migration and administration suite passed, alongside workspace isolation, account deletion cascades and nine legacy PostgREST authorization cases. The tests exercised anonymous and ordinary users, both administrator assurance levels, draft privacy, immutable publication history, request privacy, restriction enforcement, and archive removal of public catalog entries, editorial pages and media.
- All three configured Chromium scenarios passed against disposable local Auth, PostgREST and SMTP capture. The administrator scenario enrolled and verified a real TOTP factor and checked that the dashboard was withheld before verification. Configured account tests also exercised registration, recovery, guest import, private workspace and deletion.
- Guest Chromium reported 17 passing cases and three expected configured-auth skips. The passing cases covered anonymous administration rejection, offline calculation, saved configuration restoration, sharing and export, keyboard navigation, mobile-width layouts and light/dark accessibility smoke checks. Attempts using occupied ports or the default package manager and browser paths encountered local runner errors. The isolated run used the installed Chromium fixture and a dedicated port.
- The sampled production HTML referenced 197,959 gzip bytes per calculator against a 200,000-byte budget, 181,556 on home, 183,765 on share and 183,908 on an editorial page against the 190,000-byte budgets. The sampled scripts contained no administrator verification copy. This check did not rerun the deferred restoration or Lighthouse benchmarks.
- [Administrator setup](ADMINISTRATOR-SETUP.md) documents local and hosted bootstrap. Hosted administrator MFA, Google OAuth, SMTP, catalog publication and production verification remain open. Wider browser coverage, physical-device testing and Lighthouse remain Phase 7 work.

Product media currently supports bounded PNG uploads. The dashboard exposes archive from the published state. Archiving an active revision while its successor is in draft or review is supported by the database operation and lacks a dashboard control. The responsive and accessibility smoke results above cover the public shell and calculators. The authenticated dashboard browser check covered access and MFA on desktop.

### Calculator and account-save follow-up

Account saving is visible from the results and confirms the saved record with a direct link. Duplicate saves resolve to the existing private record for the same owner, type and snapshot. Saving remains explicit, and device storage and account storage remain separate options.

Result helpers describe the engine's reserve, conversion, overhead and sizing calculations. The runtime summary includes the declared capacity and the energy available after reserve. Desktop results stay sticky with bounded scrolling, while a successful calculation moves focus to the results on mobile. Current and pinned power-station selections identify rated battery capacity and continuous AC output. The engine, stored snapshot format and published equipment ratings are unchanged.

The configured Chromium account lifecycle passed against disposable local Auth, PostgREST, PostgreSQL and SMTP capture. It submitted a save from the calculator, opened the stored record through the response link and exercised guest import and duplicate prevention. The separate administrator smoke test timed out while awaiting TOTP setup. Hosted save verification remains open for the updated deployment.

The final guest production build, TypeScript, lint, formatting and all 141 unit tests passed. Guest Chromium exercised desktop sticky results, mobile focus, preset ratings, offline use, export and light/dark accessibility. Each sampled calculator route referenced 199,568 gzip bytes of JavaScript against the 200,000-byte budget.
