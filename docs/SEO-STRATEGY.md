# SEO and performance
Public routes and unique title intents:
| Route | Title |
|---|---|
| / | Free Solar Energy Calculator – SolarIQ |
| /battery-runtime-calculator | Battery Runtime Calculator – Estimate Backup Time |
| /solar-panel-calculator | Solar Panel Calculator – Daily Energy Estimate |
| /solar-battery-calculator | Solar and Battery Runtime Calculator |
| /solar-system-sizing | Solar System Sizing Calculator |
| /compare | Compare Solar Systems and Batteries |
| /appliance-wattage-guide | Appliance Wattage and Power Consumption Guide |
| /how-it-works | SolarIQ Calculation Methodology |
| /about | About SolarIQ |
| /contact | Contact SolarIQ |
| /privacy | Privacy Policy |
| /terms | Terms of Use |
Each public page: unique accurate description, canonical absolute URL, OG/Twitter metadata, H1, useful server-rendered explanation, examples, methodology and internal links. Use truthful WebApplication/BreadcrumbList structured data where appropriate; no fabricated ratings or rich-result promises. sitemap.ts includes canonical public routes only; robots.ts; private/auth/admin/shared personalized URLs noindex and protected where needed. Canonicalize parameter variants; no PII in links. Custom 404 and correct status codes. Verify Search Console after domain approval.
## Performance gates
Field p75 targets LCP <=2.5s, INP <=200ms, CLS <=0.1. Lighthouse mobile target >=95 each category, provisional lab target not guarantee; record environment and repeated runs. Initial public route JS budget proposed <=200KB gzip (measure route assets consistently); lazy charts/PDF, no unnecessary trackers, optimized fonts/images, reserved dimensions, static public content, avoid hydration of editorial content. Measure on slow mobile; use real-user metrics with privacy review after launch. No claim of CWV pass before field data exists.

## Public SEO implementation · Phase 3

The homepage and 11 approved public content routes have page-specific titles, descriptions, Open Graph and Twitter metadata. Public calculators and editorial copy prerender. The content includes formulas, examples, assumptions, limitations, breadcrumbs and related links. The configured build supplies canonical URLs, a sitemap of the approved public routes, and content-backed BreadcrumbList and WebApplication JSON-LD where appropriate.

When the site origin is configured, Open Graph and Twitter tags reference the absolute URL of the branded 1200 × 630 PNG with alternative text. The image is a shared site asset. Individual page titles and descriptions distinguish each route.

Keep `SOLARIQ_ALLOW_INDEXING=false` for preview and local environments. The release build enables indexing only with the approved HTTPS `NEXT_PUBLIC_SITE_URL` and explicit `SOLARIQ_ALLOW_INDEXING=true`. Vercel preview stays `noindex` with the release flag present. An unconfigured site emits `noindex, nofollow`, an empty sitemap and restrictive robots rules. `/share` stays `noindex` with no canonical or sitemap entry, and its fragment stays in the browser.

Measure cold route JavaScript using the unique first-party script requests in a clean browser context after initial hydration, gzip each resource and sum the bytes. Measure calculation, chart and PDF assets after their individual actions. The working budgets are 190,000 gzip bytes for the homepage and editorial routes and 200,000 for calculator delivery before optional calculation code. The standalone engine and late report assets have separate measurements in the progress record. Compare these measurements with the final route data when evaluating readiness.
# Equipment discoverability

Phase 4.1 extends server-rendered methodology. Equipment directory, manufacturer and model routes are reserved until verified source material supports distinct useful pages. Exclude drafts and requests. See [content criteria](EQUIPMENT-CATALOG.md).

## Equipment editorial pages

A published model can have a stable `/solar-generators/{slug}` page with verified ratings, manufacturer evidence and original guidance. Canonical and sitemap eligibility follow both site indexing and per-model opt-in. The migration removes archived editorial pages from the public projection. Page guidance and description have minimum lengths and indexed titles must be unique.
