# Design system
Brand: SolarIQ by Bright Webs; tagline Know your power before you buy. Emerald #059669, navy #0F172A, amber #F59E0B, light #F8FAFC, dark #020617, error #DC2626. Use semantic tokens and verify contrast (adjust shades for text). Premium restrained dashboard, light/dark, no heavy 3D. Mobile-first 320px upward, single-column forms, desktop split inputs/results, sticky mobile result only if it does not obscure controls. System input → appliances → results → assumptions → save/export. Show W vs Wh, average vs peak, and warnings near relevant fields. Accessible charts with text/table equivalents; keyboard navigation, visible focus, labels, error associations, reduced motion, screen reader announcements throttled. Target WCAG 2.2 AA, 44px comfortable touch targets. Include empty/loading/error/success states, no forced signup. Public navigation and footer credit Bright Webs; actual link to be confirmed. Test 320/375/768/1024/1440 widths and both themes.

## Public interface · Phase 3

The site uses a light or dark surface palette with deep navy type, an emerald action color, and amber for solar and caution. The brand emerald remains available for accents. Light-theme controls use the darker emerald `#047857` and dark-theme controls use light emerald with dark text for contrast. The explicit theme selector persists System, Light or Dark in the current browser.

The homepage uses a static energy-flow illustration with an accessible description. Calculator pages use a single-column form and results on narrow screens and split the two regions when width permits. The results are in the page flow. The interface uses native inputs, disclosure and table semantics, 44 px primary controls, visible keyboard focus, and a skip link. Numeric errors have a linked summary. Calculation results are announced after a deliberate submit or import.

Simulation charts use static SVG and separate series by line pattern. The same measurements are available in a keyboard-scrollable interval table. Chart and PDF code load on request. Reports use the bundled OFL Noto Sans font for the supported Latin, Greek and Cyrillic text. The site itself uses system fonts.

The SolarIQ wordmark combines a solar-panel and sun mark with an emerald IQ accent. The header, footer and favicon use the same SVG. The 1200 × 630 social card uses the corresponding design and a clearly labeled illustrative profile. Keep the editable artwork in `src/content/brand/solariq-social.svg` and export the matching PNG to `public/brand/solariq-social.png` when it changes.
# Equipment and energy

Use accessible disclosure controls, search and native selection for presets. Keep declared capacity, estimated delivery and retained energy distinctly labeled. Pair the runtime meter with readable text and the underlying ledger.
