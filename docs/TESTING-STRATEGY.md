# Verification
Vitest unit tests colocated with core; integration tests for persistence/auth; Playwright guest and authenticated journeys. Golden vectors in CALCULATION-SPEC.md plus randomized conservation, monotonic runtime vs load, bounds, unit conversions, zero/invalid/huge inputs, mixed AC/DC, duty and schedule. Test rounding only at presentation. Compare and PDF must match engine. Test local storage corruption, share link validation, guest migration consent, account deletion, RLS with two users and anonymous, admin denial, rate limits, redirect safety. Test mobile widths, keyboard, screen reader smoke, axe and manual contrast, both themes. CI: frozen lockfile install, lint, format check, tsc --noEmit, unit/integration, dependency/secret scan, production build, Playwright, accessibility and Lighthouse on preview. Define scripts in package.json at foundation. Use isolated test DB and fake credentials; never production data. Record commands, results, skipped tests and blockers. No release with failing core, auth or security tests; performance exceptions require approval. Field CWV measured post-launch.

## Phase 2 calculation coverage

`pnpm test` runs the existing site tests and calculation suites in `src/core/energy`. The fixture suite checks the approved runtime, mixed load, battery, solar and sizing examples and deterministic scenario replay. The simulation suite checks both daily and per-interval bus, storage and appliance ledgers, subinterval and midnight boundaries, both storage events, recovery after reserve, clipping and distinct charger limits. Its fixed-seed set runs 48 simulations across four resolutions, varied schedules, efficiencies, caps and opening states, with an additional supported high-scale case. Validation tests reject malformed payloads, inconsistent units/schedules, non-finite/out-of-range inputs and measurements that cannot establish a bus profile.

Conservation uses the combined absolute and relative tolerance in the calculation contract. Runtime monotonicity and finite, versioned output are checked independently. Benchmarks report a separate Chromium CPU-throttled run and result sizes. The mobile emulator describes a benchmark environment. Representative Android and cross-browser performance remain part of the later release evidence.

The Phase 1 Chromium test suite runs against the Phase 2 production build with Supabase variables unset. Cold fixture diagnostics use fresh Chromium processes and page contexts without an overlapping benchmark. Log their startup timings and keep the hosted, cross-browser, Lighthouse, CWV and production header gates visible.

## Public experience verification · Phase 3

Run `pnpm test` for unchanged mathematical and conservation suites plus calculator adapter and guest data contracts. Production-browser scenarios cover all five calculators, equipment warnings, unit switching, preserved advanced values, measured input boundaries, comparison, storage corruption, sharing, a real PDF download, accessible charts and their table, offline reloads, responsive changes and preview metadata. The Chromium suite exercises cache migration and verifies that a prepared calculator can calculate and save after network loss.

For the local Chromium, Firefox and WebKit matrix, install the Playwright browsers and opt in with `SOLARIQ_TEST_BROWSERS=all` before running `pnpm test:smoke`. Chromium-only verification checks the detailed offline lifecycle and downloadable PDF fixture. Use a preview/noindex build for the smoke suite. A separate approved-origin fixture verifies canonical metadata, sitemap exclusions and structured data.

Windows headless Firefox uses a software compositor preference for stability. The Playwright worker skips the calculated-form axe scan on that platform after repeated renderer crashes. A standalone Firefox context on the same build passed the full calculator scan with the compositor preference. Chromium and WebKit retain the full calculator scan in the suite, and Firefox retains both shell scans. Verify calculator contrast and native WebKit tab traversal on supported release hardware.

Measure initial and deferred script requests with a fresh Chromium context, and record benchmark hardware, throttling, route and action timings. Include mobile-emulated form interaction, a profile-and-load stress case, and separate Lighthouse results. Physical Android and field percentile data require separate evidence.

## Accounts and database verification · Phase 4

Run the normal quality commands against a production build with Supabase settings absent. The account smoke test checks unavailable states, private headers and an intact guest calculation. The configured account smoke test covers anonymous route protection, a rejected callback, password visibility by keyboard, 320 px reflow and a calculator-independent account layout.

For live browser email verification, use the disposable local Auth and email fixture. Set `SOLARIQ_TEST_MAIL_URL` to a loopback test service exposing the current fixture code at `GET /messages?to=<email>&purpose=<type>`. The browser test registers a unique fixture mailbox, verifies email, resumes a guest configuration, logs out, resets the password, signs in again and deletes the test account. Use captured email for this run. Live Google and hosted SMTP are separate provider checks.

Run `pnpm test:rls` against a fresh local direct PostgREST API. Set `SOLARIQ_TEST_DB_API` to its loopback API prefix, `SOLARIQ_TEST_USER_A`, `SOLARIQ_TEST_USER_B`, `SOLARIQ_TEST_TOKEN_A` and `SOLARIQ_TEST_TOKEN_B` to two disposable verified identities, and `SOLARIQ_TEST_API_KEY` to the local gateway's publishable key where required. `SOLARIQ_TEST_EXPIRED_TOKEN` exercises signed expiration when available. The suite checks anonymous grants, own operations, cross-user isolation, ownership changes, foreign references, payload constraints and role changes. Direct database/API traffic is separate from browser authentication checks.

The Windows native verification used real PostgreSQL 16.16 and PostgREST 16.7. A disposable prelude supplied the Auth identity rows and JWT owner function when testing outside the Supabase CLI. The nine direct API checks and an additional SQL cascade check passed. The cascade fixture rolls back its test transaction.
# Equipment verification

Run the catalog tests and Chromium equipment smoke test with the production build. The latter checks offline picker loading, editing rated inputs and restoring manually saved configurations. Apply both migrations to a disposable database before running `tests/database/equipment-publication.sql`. Recheck the gzip budgets and report browser conditions with the measurements.

## Phase 6 tests

Apply all migrations to the disposable database and run `tests/database/administration.sql` with the native fixture identities. The checks distinguish anonymous, ordinary AAL2, administrator AAL1 and administrator AAL2 access, then exercise draft privacy, a denied publication, archive projection, audit privileges and revision retention. These database checks simulate signed-session claims at the PostgreSQL boundary. Browser smoke checks anonymous route protection separately.
