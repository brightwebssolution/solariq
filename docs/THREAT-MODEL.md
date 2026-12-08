# Threat model
Assets: user identities, saved systems, reports, admin permissions, credentials, calculation integrity and service availability. Boundaries: browser/server, server/database, OAuth, future image provider. Anonymous visitors and authenticated users are untrusted.
| Threat | Control | Verification |
|---|---|---|
| Cross-user access/IDOR | RLS + server ownership checks | two-user CRUD tests |
| Admin escalation | protected role source, deny by default | normal user admin tests |
| XSS/shared URL injection | schema limits, escaping, CSP | hostile payload tests |
| CSRF/open redirect | origin checks, safe redirects | cross-origin tests |
| Credential abuse | provider limits, durable rate limits | throttling tests |
| Secret leakage | server-only env, scanning | inspect build/logs |
| Resource exhaustion | payload and simulation bounds | oversized input tests |
| Cache leakage | private no-store | two-session tests |
| Calculation tampering | deterministic versioned engine | golden vectors |
| Future image abuse | MIME/magic bytes, size limits, no URL fetching, quotas, no retention | phase 9 tests |
Residual risks: estimates differ from equipment, free-tier outages, unknown surge and battery characteristics. Owner must review risks before launch. No claim of security certification.
