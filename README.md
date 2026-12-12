# SolarIQ by Bright Webs

![SolarIQ by Bright Webs. Know your power before you buy.](public/brand/solariq-social.png)

SolarIQ helps homeowners, businesses and installers estimate battery backup, solar generation and system size before choosing equipment. The five public tools use a deterministic calculation engine and run in the browser. Guests can compare systems, browse the appliance catalog, save configurations on their device, share setups and download PDF reports.

## Run locally

Use the Node.js 24 version in [`.node-version`](.node-version) and pnpm 10.34.9. Run these commands from this directory.

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm dev --hostname 127.0.0.1
```

Open [the local homepage](http://127.0.0.1:3000). If Corepack is unavailable, install the pinned pnpm version with `npm install --global pnpm@10.34.9`.

You can use the homepage, calculators and guest tools with no environment file. The account routes show an unavailable state until Supabase is configured. Preparing offline access stores the essential assets for the current calculator. The first use of charts or PDF export can need a connection.

| Tool | Route |
| --- | --- |
| Battery runtime | `/battery-runtime-calculator` |
| Solar generation | `/solar-panel-calculator` |
| Solar and battery simulation | `/solar-battery-calculator` |
| Solar system sizing | `/solar-system-sizing` |
| System comparison | `/compare` |
| Appliance wattage guide | `/appliance-wattage-guide` |

## Connect Supabase first

1. Open or create a Supabase **project** for development or staging. From the project's **Connect** dialog or **Settings → API Keys**, copy the Project URL and publishable key. Place local values in `.env.local`, which Git ignores. [Supabase API key guide](https://supabase.com/docs/guides/getting-started/api-keys)
2. Review [the Phase 4 migration](supabase/migrations/20261208000100_owned_data.sql) and apply it to the approved development database. See the [deployment runbook](docs/DEPLOYMENT.md) for local Supabase setup, migration checks and rollback planning.
3. In **Authentication → URL Configuration**, set the **Site URL** to the exact app origin. Use `http://127.0.0.1:3000` when testing locally on port 3000. For hosted account testing, use your stable HTTPS preview origin and allow its exact `/auth/callback` URL. Add the local callback separately when needed. [Supabase redirect URL guide](https://supabase.com/docs/guides/auth/redirect-urls)
4. Enable email confirmation and use the [supplied six-digit code templates](supabase/templates) for confirmation, recovery and deletion proof. Configure a development mail catcher or approved hosted SMTP before testing email delivery. Enable Google only after configuring it in Supabase and Google Cloud. [Email template guide](https://supabase.com/docs/guides/auth/auth-email-templates)

```dotenv
NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3000
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SOLARIQ_AUTH_GOOGLE=false
SOLARIQ_ALLOW_INDEXING=false
SOLARIQ_SUPABASE_SECRET_KEY=
```

Paste your public key into `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Leave `SOLARIQ_SUPABASE_SECRET_KEY` blank for ordinary sign-in tests. When you are ready to test account deletion, put the Supabase secret key in that server-only variable. Keep provider secrets out of Git, browser code and all `NEXT_PUBLIC_` variables. Restart the local server after changing `.env.local`. [Environment template](.env.example)

## Connect GitHub to Vercel

1. Verify that the existing GitHub repository is the one intended for SolarIQ. Review its branch history before connecting this local checkout. Once the changes are approved for publication, make the approved branch available on GitHub.
2. In Vercel, choose **Add New → Project** and import that GitHub repository. Select **Next.js** and use the directory containing `package.json` as the root. Review the production branch before enabling automatic deployments. Subsequent pushes can trigger Vercel builds. [Vercel GitHub integration](https://vercel.com/docs/git/vercel-for-github)
3. Add the Supabase URL and publishable key in **Settings → Environment Variables** for the environment you are connecting. Set `NEXT_PUBLIC_SITE_URL` to that environment's exact HTTPS origin. Use a stable preview hostname for account testing and keep preview credentials separate from production credentials. Set `SOLARIQ_ALLOW_INDEXING=false` until the canonical domain and release are approved. [Vercel environment variables](https://vercel.com/docs/environment-variables)
4. Start with an approved preview. Verify the public tools, account configuration, email flows, row isolation and noindex before granting approval for production. The public tools can also run as a guest-only preview with the Supabase values blank.

## Verify changes

```sh
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:smoke
pnpm audit --audit-level high
```

`pnpm test:rls` runs direct API isolation checks against an explicitly configured disposable local database. See the [testing guide](docs/TESTING-STRATEGY.md) for fixture variables, scoped browser checks and the measurement method.

## Project references

- [Architecture](docs/ARCHITECTURE.md), [versioned calculation specification](docs/CALCULATION-SPEC.md) and [database design](docs/DATABASE-SCHEMA.md)
- [Security policy](SECURITY.md), [threat model](docs/THREAT-MODEL.md) and [deployment runbook](docs/DEPLOYMENT.md)
- [Development handover](docs/PROGRESS.md), [decisions](docs/DECISIONS.md) and [phase gates](docs/TASKS.md)

SolarIQ estimates are planning inputs. Verify equipment ratings and installation requirements before purchasing or installing a system.
