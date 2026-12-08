# SolarIQ development handover

**8 December 2026 · Phase 1 complete. Phase 2 awaits explicit approval.** The Phase 0 proposals approved by the owner are recorded in [DECISIONS.md](DECISIONS.md). [TASKS.md](TASKS.md) remains the source of phase gates.

## Implemented foundation

- Initialized the authorized Git root on `main`. The working tree contains the pinned dependency lockfile. Commits, remotes, deployments and external provisioning require separate authorization.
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

## Pending decisions and next action

- Before Phase 2, approve the v1 calculation rules and bounds in P0-03. Specify the capacity basis and reserve semantics, measured and modeled solar boundaries, partial scheduling and reserve events, units, numerical tolerances, versioning and fixture provenance.
- After explicit Phase 2 approval, implement pure units, input and result contracts, then battery/runtime, solar, five-minute simulation and sizing modules. Verify the approved golden fixtures and add boundary, monotonicity and step conservation tests. Keep application UI and persistence out of the engine phase.
- Before later gates, resolve sharing scope, sourced catalog data, auth/data and hosting decisions. The GitHub workflow requires an authorized remote for its first hosted run. Host plan, Supabase region, SMTP, retention, AI, subscriptions and advanced offline work remain deferred.
