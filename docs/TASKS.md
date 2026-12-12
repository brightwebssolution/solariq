# Phase gates
Each phase requires approval to start and a verification report before the next phase. See [PROGRESS.md](PROGRESS.md) for current evidence.
- [x] 0 Planning: reconcile docs, decisions, versions, threat model, fixtures and acceptance criteria; no app code.
- [x] 1 Foundation: scaffold Next.js, strict TS, pnpm, design tokens, lint/test/build scripts, CI, env validation; clean build.
- [x] 2 Engine: implement pure modules and all golden/edge/conservation tests; no UI formulas.
- [x] 3 Public UI: calculators, catalog, comparison, simulation, share/local save, PDF, editorial pages; guest E2E and accessibility.
- [x] 4 Auth/data: migrations, RLS, Google/email flows, recovery, server auth; two-user isolation tests. Local verification complete. Hosted Google and SMTP checks remain release gates.
- [ ] 5 Dashboard: saved systems, personal appliances, history, reports, settings, deletion and guest import; CRUD E2E.
- [ ] 6 Admin: catalog, feedback, audit; role denial tests and no broad user browsing.
- [ ] 7 QA: full CI, threat review, mobile/SEO/Lighthouse, fix defects; document measured vs target.
- [ ] 8 Release: approved preview, hosting terms, domain, production migration, smoke tests, rollback and monitoring.
- [ ] 9 Future: scanner adapter, provider selection, quotas, consent, image validation, structured extraction, user confirmation; no AI calculations. Live weather and professional features separately scoped.
