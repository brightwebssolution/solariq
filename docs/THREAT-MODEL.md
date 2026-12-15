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

## Phase 4 account boundaries

Same-origin POST checking and Next.js Server Actions guard browser mutations. Provider OAuth uses PKCE and a short continuation cookie. Redirect targets use the allowed calculator and account routes. Verification and recovery codes are entered into forms. A callback authorization code is consumed once and excluded from logging at the deployment boundary. The access and refresh tokens travel in HttpOnly cookies. Identity verification and RLS remain independent of route redirects.

User metadata, profile preferences and browser fields grant no elevated permissions. The account deletion action uses the current verified user ID and requires proof from the same inbox, followed by an exact typed confirmation. The service credential is restricted to the provider deletion call. The cascade applies only to this user. Hosted backups and provider account deletion have separate retention and control.

Private response caching stays disabled. The calculator worker accepts only its established public route and static asset allowlist. Auth email cooldowns, request thresholds and token verification limits come from Supabase. Hosted ingress limits and trusted end-user IP handling need release approval. Future privileged accounts require a server-managed role source and administrator MFA.
# Catalog boundary

Public catalog updates are bounded, versioned and schema-validated. Only the publication projection is exposed. Manufacturer links are HTTPS and remain outbound links. Private request content stays out of the projection and must not be fetched by a privileged server without explicit SSRF controls. Publishing, MFA and audit are Phase 6 gates.

## Phase 6 controls

A private membership table and signed `aal2` claim protect administrative RPCs. The application also verifies the user on route entry. The database operator manages role assignment and removal. Administrative writes use same-origin checks. Request URLs remain inert text in the review queue. Audit records contain actor, action, target and time, and have no client write path. Account support exposes identifiers and status, with private workspace records excluded.
