# Product requirements
## Purpose
Help households, businesses, portable power station buyers and installers estimate energy needs before purchasing equipment. Global audience; Nigeria-friendly examples; English first. Free public access, no registration wall.
## MVP
- Battery runtime: Wh or voltage/Ah, chemistry, charge, reserve, AC/DC loads, quantity, duty cycle, editable losses and overhead. Display runtime, usable energy, demand and assumptions.
- Solar generation: array nameplate W, peak sun hours, derating; distinguish daily Wh from instantaneous W; optional measured input and input cap.
- Combined calculator: 24-hour schedule, solar profile, battery state, charging limits, unmet load, surplus and time to reserve; sunny/cloudy scenarios clearly hypothetical.
- Sizing: target backup hours, daily consumption, recommended nominal battery, array and inverter continuous demand; surge and compatibility warnings, not installation approval.
- Appliance catalog: editable estimated wattage, AC/DC, quantity, hours, duty cycle, optional surge; custom entries and source notes.
- Compare two configurations under identical assumptions; share links with non-sensitive configuration only; client-generated PDF and local saving without account.
- Optional email/password and Google sign-in; dashboard for saved systems, personal appliances, history, reports, settings and account deletion. Explicit opt-in to migrate guest data.
- Basic admin: catalog edits, feedback review, audit trail; no unrestricted user data browsing. Public methodology, guide, about, contact, privacy and terms.
## Non-goals
No electrical installation certification, live equipment control, paid subscriptions, AI scanner, live weather or installer marketplace at launch. Future scanner extracts label fields with confidence and user confirmation; deterministic engine calculates. No image retention by default.
## Acceptance
Guest can complete every calculator, compare, export and share without login. Registered users can CRUD only their own records. Admin permissions enforced server-side. All estimates show assumptions and limitations; invalid input gives actionable errors. Mobile and keyboard workflows work. No misleading perpetual runtime claim. Public content is crawlable; private data is not exposed. Release gates in TESTING-STRATEGY.md.
# Equipment planning extension

Phase 4.1 adds free portable station selection, comparable energy estimates and a published catalog projection. Phase 5 adds private customer equipment requests and dashboard management. Phase 6 adds verified publishing. See [catalog requirements](EQUIPMENT-CATALOG.md).
