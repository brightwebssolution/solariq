# Phase gates
Each phase requires approval to start and a verification report before the next phase. See [PROGRESS.md](PROGRESS.md) for current evidence.
- [x] 0 Planning: reconcile docs, decisions, versions, threat model, fixtures and acceptance criteria; no app code.
- [x] 1 Foundation: scaffold Next.js, strict TS, pnpm, design tokens, lint/test/build scripts, CI, env validation; clean build.
- [x] 2 Engine: implement pure modules and all golden/edge/conservation tests; no UI formulas.
- [x] 3 Public UI: calculators, catalog, comparison, simulation, share/local save, PDF, editorial pages; guest E2E and accessibility.
- [x] 4 Auth/data: migrations, RLS, Google/email flows, recovery, server auth; two-user isolation tests. Local verification complete. Hosted Google and SMTP checks remain release gates.
- [x] 4.1 Equipment: verified portable station presets, equipment selection, energy transparency, efficiency scenarios and public catalog architecture. Accepted for stabilization review. See [EQUIPMENT-CATALOG.md](EQUIPMENT-CATALOG.md).
- [ ] 4.2 Stabilization checkpoint: review comparable restoration timings, catalog evidence, energy transparency, local regression gates and Git boundaries. Owner approval is required before Phase 5. See [PROGRESS.md](PROGRESS.md).
- [ ] 5 Dashboard and customer equipment requests: saved systems, personal equipment and appliances, history, reports, settings and consent-based guest import.
- [ ] 6 Administration and dynamic publishing: catalog verification, publishing and archiving, feedback, requests, MFA, restricted roles, media and audit.
- [ ] 7 Final QA: full CI, threat review, accuracy, accessibility, mobile, SEO, Lighthouse and release evidence.
- [ ] 8 Deployment: approved preview, hosting, canonical domain, production migration, smoke tests, rollback and monitoring.
- [ ] 9 AI-assisted scanning: provider selection, quotas, consent, image validation, structured extraction and user confirmation. Calculations remain deterministic. Live weather and professional features are separately scoped.
