# Decision log
Proposed, pending Phase 0 review: working brand SolarIQ; modular monolith; Next.js/Supabase/Vercel; optional accounts; browser-first deterministic engine; 5-minute simulation; free MVP; AI deferred. Open: domain/trademark, hosting plan and quotas, OAuth/SMTP, catalog sources, legal/privacy contact, retention, actual device defaults, performance budget measurement. Record date, status, context, alternatives, rationale and consequences for each approved decision.

## Phase 0 proposals · 8 December 2026

This table preserves the Phase 0 proposals. The approvals below supersede the applicable portions. The findings, alternatives and acceptance criteria are in the [Phase 0 review](PHASE-0.md).

| ID | Decision | Recommendation and consequence | Needed by |
| --- | --- | --- | --- |
| P0-01 | Phase 1 authorization and repository baseline | Confirm this folder as the intended Git root or supply the existing checkout. Begin the foundation only after approval. A confirmed new root supports local Git setup, and any remote publication needs separate authorization. | Phase 1 start |
| P0-02 | Runtime, package manager and browser floor | Use Node 24 LTS, patched stable Next.js 16.x with its compatible React 19 pair, pinned pnpm 10.x, and Tailwind 4 with the documented browser floor. Retain an older-browser option via Tailwind 3.4 or simpler CSS if audience requirements call for it. Resolve exact dependency versions with a frozen install and build. | Phase 1 start |
| P0-03 | Calculation model v1 | Approve the proposed battery capacity basis and reserve behavior, boundaries between measured and modeled solar, five-minute schedule and event semantics, conservation and sizing rules. Freeze numeric bounds, tolerance, assumptions versions, estimated defaults and evidence requirements before coding the engine. | Phase 2 start |
| P0-04 | Offline scope, sharing and performance | Keep calculators, comparison, local save and link creation usable offline after readiness. Require connectivity for first use of lazy charts and PDF unless expanded offline support is approved. Prefer a dedicated non-indexable fragment share route with an allowlisted payload. Decide how detailed measured profiles are shared, confirm a size ceiling and local export fallback, and approve the proposed mobile JS and Lighthouse measurement methods. | Phase 3 start |
| P0-05 | Catalog and public content | Use a locally bundled, reviewed catalog snapshot with provenance, usage rights, an estimated range where supported and a review date. Approve sources and actual appliance/default examples before publication. Decide how admin publishing refreshes the public catalog without making calculators fetch data during use. Approve contact-page behavior and source and ownership of public copy. | Phase 3 start for initial sources and contact scope, Phase 6 for publishing |
| P0-06 | Ownership, data integrity and deletion | Prefer a versioned system configuration document with appliance snapshots. If independent appliance-row edits are required, use relational children with composite ownership keys instead. Freeze history/report scope, update and import behavior, grants/RLS, and privacy-related deletion and retention rules before creating the affected tables and constraints. | Phase 4 start for schema, Phase 5 for account flows |
| P0-07 | Admin trust and abuse controls | Prefer a protected role table, scoped transactions with redacted audit events, durable throttling, and no direct anonymous feedback insert. Choose the limiter, quotas, audit access and retention before exposing endpoints, including any earlier auth endpoints that require rate controls. | Before affected endpoints in Phases 4 and 6 |
| P0-08 | Hosting, external identity and SMTP | Approve commercial-use hosting and cost, local and remote environment separation, Supabase tier/region, OAuth owner and exact callbacks, and custom SMTP. Use a disposable local or CI environment for auth/data tests where supported. A hosted test environment and all provider setup require separate external authorization. | Before external testing or provisioning, finalized for Phase 8 |
| P0-09 | Brand, launch ownership and privacy | Confirm brand/domain and Bright Webs footer link, privacy/terms review, privacy and security contacts, data and backup retention, monitoring/analytics scope, telemetry consent as applicable, and release/rollback owner. Decide the static-compatible public CSP approach and verify policy and performance evidence before public launch. | Before affected publication and account launch, finalized for Phase 8 |

## Phase 1 approvals · 8 December 2026

| ID | Status | Approved direction and consequences |
| --- | --- | --- |
| P0-01 | Approved | The SolarIQ working folder is the project and Git root. Phase 1 and local Git initialization are authorized. Remote creation, publishing, provisioning, and deployments require separate authorization. |
| P0-02 | Approved | Use Node 24 LTS, patched stable Next.js 16.x and compatible React 19, pinned pnpm 10, Tailwind 4, strict TypeScript, and the stated browser floor including Firefox 128. Lock dependencies and verify the actual peer ranges and checks. |
| P0-03 | Architecture approved, v1 rules open | Keep the deterministic energy engine independent of framework and provider code. Version assumptions. Approve the detailed energy inputs, formulas, edge behavior and bounds at the Phase 2 gate. |
| P0-04 | Performance priority approved, detailed contract open | Keep public calculator computation local and independent of auth or the database. Server-render indexable public content. Prioritize initial load over first-use offline PDF and advanced charts. Sharing scope and performance measurement details remain at the Phase 3 gate. |
| P0-06 | Storage approach approved, operations open | Store one versioned configuration snapshot per saved system, including appliance settings. Use per-operation server authorization and RLS for future account data. Define migrations, integrity controls, import and retention at the later gates. |

Production hosting, Supabase region, SMTP provider and data retention remain open. AI provider selection, subscriptions and advanced offline work are outside the Phase 1 scope.

## Foundation implementation notes · 8 December 2026

ESLint 9 has reached end of life, and the bundled Next preset still resolves React and JSX accessibility plugins whose peer ranges exclude ESLint 10. The foundation uses supported ESLint 10 with Next’s official recommended and Core Web Vitals rules and the compatible TypeScript ESLint preset. Browser smoke tests run axe for the public shell. TypeScript 6.0.3 stays within the lint parser’s supported range. Peer and engine checks stay strict.

The shared theme follows the operating system preference via CSS. An unconfigured site origin emits noindex. A configured HTTPS origin supplies the canonical URL. The app sets framing, content-type, referrer and permissions headers. TLS-only HSTS and a tested CSP remain release dependencies.

## Phase 2 engine decisions · 8 December 2026

| ID | Status | Decision and consequence |
| --- | --- | --- |
| P0-03 | Approved v1 contract | The Phase 2 authorization establishes the unit, reserve, conversion, solar, schedule, event, and sizing contracts. `CALCULATION-SPEC.md` records how explicit model selections and validated data are applied. Engine and assumptions versions start at 1.0.0. |
| P2-01 | Implemented | Nominal reserve is the more restrictive of the chemistry/manufacturer and user limits. Declared usable SOC and additional margin use the usable window. Overall AC efficiency bundles active idle overhead at the supplied efficiency point. |
| P2-02 | Implemented | Positive daily energy requires a chosen illustrative profile for simulation. Panel readings need explicit panel-to-bus efficiency. A battery-side reading can be reported in its source units. Simulating shared-bus supply also needs data at the shared-bus boundary. |
| P2-03 | Implemented | Use a five-minute output grid and exact schedule and profile transitions within it. The shared-bus ledger records aggregate partial service by proportional energy allocation. This convention avoids asserting device-level priority. |
| P2-04 | Implemented | Bound the input and output sizes and compare Wh balances using absolute plus relative tolerances. Use the existing Zod parser and add zero package dependencies. Keep calculator UI integration and route bundle measurement at the Phase 3 gate. |

## Public experience decisions · 8 December 2026

| Decision | Implementation |
| --- | --- |
| Guest saves and links | Keep one local save per calculator using the versioned envelope. Share through a dedicated non-indexable fragment route. Bound links at 12,000 characters and 8,192 decoded bytes. Offer a validated 512 KiB JSON file fallback. |
| Catalog provenance | Use illustrative, editable planning data for unverified categories, explicitly labeled. Include sourced Philips model 046677455507 and UniFi U6 Lite examples and a U.S. Department of Energy measurement reference. |
| Offline preparation | Cache the opted-in public route and essential assets, acknowledge completion through the worker, and keep the PDF and chart first loads on demand. |
| Reports | Pin jsPDF 4.2.1 for paginated text PDF downloads and vendor the original OFL Noto Sans font for broader character coverage. Use a text-only PDF surface and fixed trusted font URL. |
| Indexing and contact | Gate canonical indexing on approved HTTPS origin and explicit release opt-in. Use informational contact and policy pages pending approved publication details. |
| Browser security | Enforce baseline framing, base URL, form, object and worker directives in the production build. Exercise a stricter script/style candidate in report-only mode to observe Next-generated inline content. The release gate retains a full production CSP and HSTS review. |

## Authentication and data decisions · 8 December 2026

| Decision | Implementation |
| --- | --- |
| Server-managed sessions | Pin the Supabase SSR and JS SDKs. Keep account clients server-only, use HttpOnly session cookies, and scope refresh to the account path. Public navigation checks configuration without contacting Auth. |
| Verification and recovery | Use six-digit emailed codes in forms. Use PKCE for Google and exact callback and return paths. OAuth and hosted email await actual provider configuration. |
| Owned snapshots | Store one bounded versioned configuration with the engine request or two simulation requests. History stores inputs and version stamps for replay. Future dashboard writes use the engine parser. Direct rows are validated against the database envelope and remain untrusted for replay. |
| Role boundary | Give users ordinary authenticated roles and column-level grants. Profile data carries no privileged role. Add an authoritative role source and administrator MFA with Phase 6. |
| Account removal | Require current Auth identity, an email proof for that identity, and typed confirmation. Delete active provider identity and cascade owned records. Keep local saves. Owner-approved backup retention remains open. |
| Abuse | Apply provider email and token controls and keep privileged credentials out of ordinary operations. Verify hosted IP handling and choose the production ingress rate policy before launch. |
# Phase 4.1 catalog and reproducibility

Publish model-specific manufacturer evidence through a bounded public snapshot. Preserve the original input and reference versions in guest transfers. Use an additive runtime result ledger and leave the existing engine request and assumptions versions in place. Administrative publishing and request handling have separate phase gates. See [catalog details](EQUIPMENT-CATALOG.md).

## Phase 4.2 stabilization decisions · 12 December 2026

| Decision | Rationale |
| --- | --- |
| Preserve engine and assumptions versions | During simulation, reuse instantaneous appliance and bus demand until the next appliance schedule boundary. Solar and report boundaries still split the energy integration. This preserves input validation, load summation order, interval output and historical numerical semantics. |
| Advance the starter publication to version 2 | Add the Nigerian oraimo OPS-7101U after matching its manufacturer model specifications to its Nigeria model reference. Keep the original spec revisions and historical transfer versions. An overlay for the new starter must have a higher publication version. |
| Require evidence for the specific regional model and the two applied ratings | Keep optional manufacturer attributes unknown and continue to use versioned assumptions. Record model suffix and sustained-output evidence gaps in [EQUIPMENT-CATALOG.md](EQUIPMENT-CATALOG.md). |
| Keep Phase 5 gated | Use the existing Phase 4 SHA-256 checkpoint as review evidence. The owner approves any Git checkpoint and any future feature work separately. |

## Phase 5 authorization · 12 December 2026

The owner approved Phase 5 and accepted the measured Phase 4.2 performance for continued development. Existing JavaScript budgets remain in force. Further restoration optimization, physical-device testing and remaining browser verification move to Phase 7. Outstanding Lighthouse and field targets remain open.

Saved workspace choices keep the engine input snapshot and a complete editable envelope together. The existing public share and local save formats remain separately compatible. The account workspace reuses the calculator and waits for an explicit Calculate action after reopening. Guest equipment requests share a durable database limit because the current deployment contract provides no verified client address. Email address changes still require a supported hosted verification flow.

## Phase 6 operational decisions

Role changes are database operator actions with audit events. The initial catalog supports Nigerian portable stations and solar generators within the existing calculator contract. The settings module controls intake of new customer requests. Catalog changes never modify engineering assumptions.
