# SolarIQ by Bright Webs
SolarIQ helps people plan solar generation and battery backup before choosing equipment. The Phase 1 application serves the public shell. The energy engine and calculator routes are planned in [the phase gates](docs/TASKS.md).

## Local development

Use the Node.js 24 LTS patch in [`.node-version`](.node-version) and the pnpm 10 pin in [`package.json`](package.json). From the repository root, run `corepack enable`, `pnpm install --frozen-lockfile`, and `pnpm dev`. Open `http://localhost:3000`.

The shell runs with no `.env` file. For public metadata on the approved production build, set `NEXT_PUBLIC_SITE_URL` to the HTTPS origin and rebuild. Local and preview builds can leave it blank to emit `noindex`. The [sample environment file](.env.example) documents the variables. Supabase keys are reserved for Phase 4.

Run `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test`, `pnpm build`, and `pnpm audit --audit-level high`. For the production-shell smoke tests, run `pnpm exec playwright install chromium`, then `pnpm test:smoke` after the build. The quality workflow uses the same package pins and adds a redacted secret scan. Browser support targets Chromium and Edge 111+, Safari and iOS 16.4+, and Firefox 128+.

See [developer handover](docs/PROGRESS.md) for verification results and outstanding gates. Hosting, domain, and provider setup still require approval. Numerical defaults are estimates unless supported by measured equipment data.

## Reading order
AGENTS.md → docs/PRD.md → ARCHITECTURE.md → CALCULATION-SPEC.md → DATABASE-SCHEMA.md → SECURITY.md and THREAT-MODEL.md → DESIGN-SYSTEM.md → SEO-STRATEGY.md → TESTING-STRATEGY.md → DEPLOYMENT.md → TASKS.md. The reusable skill lives in `.agents/skills/brightwebs-production-engineering/`.
