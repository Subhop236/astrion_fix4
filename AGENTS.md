# AGENTS.md — working agreement for AI coding agents

This file tells any AI coding agent (or human contributor) how ASTRION — Earth & Space Observatory is built and what must not break. Read it before changing code. The longer rationale lives in `docs/`.

## What this project is

ASTRION — Earth & Space Observatory (Scientific Intelligence & Discovery Lab) — is a static React + TypeScript + Vite + Tailwind app for Grade 9–12 students. It explores two bundled, real public datasets (ERA5 daily climate for 8 Indian cities, 1991–2025; NASA Exoplanet Archive `PSCompPars`, 6,488 planets) and answers six guided scientific questions with a **deterministic reasoning engine** that shows its evidence, missing information, limitations and a classification.

Non-negotiables:

1. **₹0 budget.** No paid APIs, paid hosting, premium packages or paid fonts. No external LLM APIs at runtime. Nothing in the repo may require a secret or an account.
2. **No fabricated content.** Every number shown to a user must come from the bundled snapshots or from a calculation on them. Never hard-code a statistic into a component or an explanation template; compute it in `src/engine/` and pass it in. No invented testimonials, users, results or “benchmarks”.
3. **No fake AI.** The app has no language model. The keyword matcher in `src/engine/reasoning/index.ts` is a readable rule table; it must return `null` for questions outside the six guided ones, and the UI must say “Not supported”. Copy must never imply the app “thinks”, “understands” or “predicts”.
4. **Scientific honesty.** No causal claims from local trends; no forecasts; no habitability or Earth-like claims from radius or equilibrium temperature; `null` is never zero; rainfall totals are sums of daily values, never averages of daily rainfall; every anomaly names its baseline; the Earth-sized definition (`0.8–1.4 R⊕`) is labelled as ASTRION's working definition; orbit illustrations are labelled schematic.
5. **Everything in the navigation works.** No placeholder pages, dead buttons, lorem ipsum or “coming soon”. Unfinished code must not be reachable from production navigation.
6. **No secrets, no auth, no tracking.** No analytics, cookies, accounts or API keys.

## Commands

```bash
npm install
npm run dev              # Vite dev server, 127.0.0.1:5173
npm run typecheck        # tsc --noEmit (strict, verbatimModuleSyntax, noUnused*)
npm run lint             # ESLint 10 flat config
npm test                 # Vitest (jsdom) — 127 tests in 8 files
npm run build            # typecheck + vite build → dist/
npm run test:e2e         # Playwright, expects a fresh `dist/` (webServer runs `npm run preview`)
npm run data:validate    # validates public/data snapshots
npm run data:all         # re-download + validate (network required)
```

Before proposing a change as done, run at least `npm run typecheck && npm run lint && npm test`. Run `npm run build && npm run test:e2e` when you touched routing, data access, styles or interactive flows.

## Tech stack and conventions

- **React 19**, function components and hooks only. Pages are lazy-loaded in `src/App.tsx`.
- **TypeScript 6** with `strict`, `verbatimModuleSyntax` (use `import type` for types), `noUnusedLocals`, `noUnusedParameters`. No `any` unless unavoidable and commented.
- **Vite 8** with `base: './'`; assets and data are resolved relatively. Data files are fetched with `dataUrl()` from `src/services/data/dataUrls.ts` — never hard-code `/data/...`.
- **React Router 7 `HashRouter`**. Because the hash is the router, never add plain `<a href="#something">` anchors for in-page jumps; use an `onClick` that calls `preventDefault()` and focuses the target (see the skip link in `src/components/layout.tsx`). Internal navigation uses `<Link to="/path?query">`.
- **Tailwind CSS v4** (`@tailwindcss/vite`) plus definitive design tokens in `src/styles/index.css`: light workspace canvas `#E7ECF1` / surface `#EEF2F6`, ink `#142331` / soft `#526474`, navy accent `#1E3A72` (strong `#152C58`), secondary blue `#3C66A8`; dark cosmos `#060C14` / surface `#0C1522`, ink `#F1F5F9` / soft `#A9BACA`, ice-blue glow `#86BCF7`, amber `#EDAA4C`, blue `#7AA9EC`. The supplied ASTRION logo is redrawn as the inline `BrandMark` in `src/components/layout.tsx` (navy geometric A + orbit arc/star + planet dots + orbital-O wordmark) and as `public/assets/brand/astrion-mark.svg` / `public/icons/favicon.svg`; keep brand accents navy/blue and retain semantic green/amber/red status colours. Reuse the `card`, `btn`, `chip`, `badge`, `input`, `select`, `label`, `table-sci`, `scroll-area`, `section-label`, `sci-label`, `inset-field` classes and neumorphic shadow tokens. Manrope (display), Inter (UI) and IBM Plex Mono (measurements) are bundled locally through `@fontsource` packages; no font CDN.
- **Charts and visuals:** Recharts, wrapped in `ChartFrame` (`src/components/charts.tsx`) so every chart gets a title, plain-language summary, PNG export and accessible labelling. Use `CHART_COLORS`. `EarthVisual` (`src/components/EarthVisual.tsx`) is a lazy-loaded Three.js (MIT) sphere with a custom lighting/atmosphere shader over the locally bundled NASA Blue Marble day texture and Black Marble Earth at Night night-lights texture, fixed studio lighting by default plus an optional approximate live day/night toggle driven by NOAA solar math (illustrative only; never an input to any calculation), cursor parallax and DOM city markers projected by the pure math in `src/components/earthMath.ts` (keep the two in sync, including parallax/tilt, and update its tests if orientation or solar math changes), optional single ISS marker with verbatim coordinates while tracking is enabled, a CSS fallback, DPR cap, offscreen/interaction pause and disposal — do not introduce another 3D framework. `spaceVisuals.tsx` holds procedural `PlanetVisual`, proportional `PlanetSizeComparison` and the reduced-motion-aware `OrbitSimulator`. Procedural planet surfaces are always labelled artistic impressions, not photographs.
- **Optional live data:** current weather comes from keyless Open-Meteo forecast (`src/services/data/liveWeather.ts`, hook `src/app/useLiveWeather.ts`, UI `src/components/weather.tsx`); the response includes an optional hourly block (capped at 48 points) for the hourly strip, and the panel has a `compact` variant used on the Dashboard. The ISS tracker (`src/services/data/issClient.ts`, `src/app/useIss.ts`, `src/components/IssTracker.tsx`) is opt-in only (off by default, 30 s refresh while enabled and visible) and can pass its latest verbatim coordinates to the Landing globe as a single marker (no interpolation or trajectory). Weather auto-refreshes at most every 10 minutes while visible. Both have loading/error/offline/stale states, caching, cancellation/timeout and only auto-refresh while the page is visible. Current weather and ISS values must **never** enter the reasoning engine or be described as evidence of climate change; the exoplanet catalogue is always labelled a static snapshot. Playwright specs use `e2e/fixtures.ts`, which stubs the forecast and ISS endpoints for hermetic tests — override routes inside a test when testing live states.
- **Bundled imagery:** files live in `public/assets/{earth,space}/`, resolve through `assetUrl()` in `src/services/data/assets.ts`, and every asset is recorded with source URL, creator, rights, retrieval date and modifications in `public/assets/ATTRIBUTION.json` and `docs/ASSET_CREDITS.md` (never label illustrative imagery as data; never imply NASA/ESA/STScI endorsement).
- **Evidence read-aloud:** optional browser Web Speech synthesis in `src/pages/Evidence.tsx` via `src/utils/readAloud.ts` and `src/app/useReadAloud.ts`. It must speak only the visible question, localized classification label, conclusion and explanation (never new claims/numbers), use `en-IN`/`hi-IN`, cancel on result/level/language change and unmount, and show a disabled control with an explanatory label when `speechSynthesis` is unavailable. Tests live in `src/tests/readAloud.test.ts` and `e2e/evidence.spec.ts`.
- **State:** Zustand. Persisted stores use keys `astrion:preferences`, `astrion:investigations`, `astrion:activity`, `astrion:compare`, `astrion:nav` (all `version: 1`, `partialize`d). The navigation store (`src/app/store/navigation.ts`) holds the workspace rail's `collapsed` state (collapsed by default below 1440 px). The async data store (`useDataStore`) is not persisted and exposes `ensureClimate`, `ensureExoplanets`, `retryClimate`, `retryExoplanets`.
- **UI copy and localisation:** every user-visible string goes through `useUi().t('English', 'हिंदी')` from `src/components/ui.tsx`. Do not leave hard-coded English strings in JSX. Page titles use `usePageTitle(t(...))`.
- **Formatting:** use helpers in `src/utils/format.ts` (`formatNumber`, `formatCount`, `formatSigned`, `formatPercent`, `formatIsoDate`, `formatDateTimeUtc`, `formatUncertainty`, `slugify`). Missing values render as `—`, never `0` or `NaN`. Numbers use `en-IN` grouping.
- **Downloads:** `downloadText` (adds a UTF-8 BOM for CSV) and `exportChartPng` from `src/utils/download.ts`.
- **Icons:** `lucide-react` only; decorative icons get `aria-hidden="true"`.
- **Imports:** relative paths (no path aliases configured). Components in `src/components/*.tsx` group several exports per file; check existing exports before adding a file.

## Where things live

| Concern | Location |
| --- | --- |
| Routes, error boundary, dataset bootstrap, preference side-effects | `src/App.tsx` |
| Pre-paint preference application, local font + CSS imports | `src/main.tsx` |
| Landing top bar, workspace rail, mobile drawer, ⌘K palette, skip link | `src/components/layout.tsx` |
| Statistics primitives (mean, median, SD, OLS, t-table CI, moving average) | `src/engine/statistics/core.ts` |
| Climate aggregation (annual, monthly, seasonal, year × month heatmap via `aggregateMonthlyByYear`, anomalies, trend, missing summary) | `src/engine/statistics/climate.ts` |
| Exoplanet filtering and summaries | `src/engine/space/exoplanets.ts` |
| Guided investigations (the six questions) + classification rules | `src/engine/reasoning/climateInvestigations.ts`, `spaceInvestigations.ts`, `index.ts` |
| Explanation templates (EN/HI, 3 levels) | `src/engine/explanations/*.ts` |
| Dataset loading, validation, caching | `src/services/data/repositories.ts` |
| Optional live Open-Meteo archive client (user-triggered) | `src/services/data/openMeteoClient.ts` |
| Optional live current-weather client + hook + UI | `src/services/data/liveWeather.ts`, `src/app/useLiveWeather.ts`, `src/components/weather.tsx` |
| Opt-in ISS tracker client + hook + UI | `src/services/data/issClient.ts`, `src/app/useIss.ts`, `src/components/IssTracker.tsx` |
| Interactive globe + projection math + procedural space visuals | `src/components/EarthVisual.tsx`, `src/components/earthMath.ts`, `src/components/spaceVisuals.tsx` |
| Brand mark, favicon and supplied logo provenance | `src/components/layout.tsx` (`BrandMark`), `public/assets/brand/astrion-mark.svg`, `public/icons/favicon.svg`, `public/assets/ATTRIBUTION.json`, `docs/ASSET_CREDITS.md` |
| Evidence read-aloud helper and hook | `src/utils/readAloud.ts`, `src/app/useReadAloud.ts`, `src/pages/Evidence.tsx` |
| Asset URL helper, attribution manifest and credits | `src/services/data/assets.ts`, `public/assets/ATTRIBUTION.json`, `docs/ASSET_CREDITS.md` |
| Snapshot generation and validation | `scripts/download-climate.mjs`, `scripts/download-exoplanets.mjs`, `scripts/validate-data.mjs` |
| Design tokens | `src/styles/index.css` |
| Tests | `src/tests/*.test.ts` (Vitest, 8 files), `e2e/*.spec.ts` (Playwright; shared live-API stubs in `e2e/fixtures.ts`) |
| Audit, feature matrix, consolidation and quality reports | `docs/AUDIT_REPORT.md`, `docs/FEATURE_MATRIX.md`, `docs/CONSOLIDATION_REPORT.md`, `docs/QUALITY_REPORT.md` |

## Changing scientific logic

- Formulas and classification thresholds are documented in `src/pages/Sources.tsx`, `docs/SCIENTIFIC_METHODS.md` and the “How this was computed” details panel of each Evidence result. **If you change a threshold, update all three and the tests in `src/tests/reasoning.test.ts`.**
- Classification rules, in order (see `docs/SCIENTIFIC_METHODS.md` for exact wording):
  - Temperature trend: `< 15` complete years → `insufficient_data`; `|total fitted change| < 0.2 °C` → `not_supported`; 95% CI of slope excludes 0 → `supported`; otherwise `partially_supported`.
  - Rainfall comparison: `< 5` complete years for either city → `insufficient_data`; difference `< 5%` of the drier mean → `partially_supported`; at least 5 shared complete years and the wetter city wins `≥ 60%` of shared years → `supported`; otherwise `partially_supported`.
  - Baseline anomaly: `< 10` baseline or `< 5` recent complete years → `insufficient_data`; `|anomaly| < 0.15 °C` → `not_supported`; `|anomaly| ≥ 0.3 °C` with `≥ 70%` of recent years on the same side → `supported`; otherwise `partially_supported`.
  - Earth-sized ⇒ Earth-like: at least one Earth-sized planet with an equilibrium temperature → `not_supported`; otherwise `insufficient_data`.
  - TRAPPIST-1 differences: planets found and period + equilibrium temperature present → `supported`; otherwise `insufficient_data`.
  - Shorter-period planets: no selected planet with a period → `insufficient_data`; any selected planet missing a period → `partially_supported`; otherwise `supported`.
- Explanations are plain template functions of computed inputs. They must not branch on anything except those inputs, language and level; they must never contain literal result numbers.
- When you add or change a guided question: extend `GuidedRequest`, `GUIDED_INVESTIGATIONS`, `defaultGuidedRequests()`, the keyword rules and `src/tests/reasoning.test.ts`; make sure the Sources thresholds table and `docs/SCIENTIFIC_METHODS.md` match.

## Changing the data

- Never edit `public/data/*.json` by hand. Re-run `npm run data:all` (needs network access to Open-Meteo and the NASA TAP service); scripts write `retrievedAt` and the exact request URLs into the snapshot metadata.
- `scripts/validate-data.mjs` must pass. It checks date contiguity, complete leap-aware years, 8 cities, 6,488-planet scale, unique names, null-vs-number shape, no non-positive radii or periods, `missingByField` consistency, Earth-sized and TRAPPIST-1 invariants, and attribution text.
- Nulls stay `null` in JSON and are counted in `retrieval.missingByField`. Never coerce them to `0` when transforming data.
- `retrievalAt` values and any statistics you quote in docs/tests must come from a fresh run; units tests that assert real-data values (for example `src/tests/statistics.test.ts`, `exoplanets.test.ts`) are intentional regression anchors for the shipped snapshot. If the snapshot is refreshed and numbers change, update the docs, the explanations' tests and `public/data` together — and say so in the commit message.

## Accessibility and UX rules

- Every page has exactly one `<h1>` (use `PageHeader`). Sections use `<section aria-labelledby>` or `aria-label`.
- Interactive controls need visible focus (`:focus-visible` is styled globally), a programmatic name, and a pressed/checked/expanded state where relevant (`aria-pressed`, `aria-expanded`).
- Charts are wrapped in `role="img"` with an `aria-label` that includes the plain-language summary. Every chart also has a text summary below it and, where relevant, a data table.
- Respect reduced motion: CSS is driven by `html[data-motion="reduce"]` and the OS `prefers-reduced-motion` query. Do not add JS animations that ignore it.
- Loading, empty, error and offline states are mandatory on data pages (`LoadingBlock`, `EmptyState`, `ErrorState`, `DataStatusChip`).
- No horizontal overflow at 360–1440 px. Grid children that contain charts or tables need `min-w-0`; wide tables go inside `.scroll-area` (`overflow-x-auto`).
- `Modal` (in `src/components/ui.tsx`) handles Escape, overlay click, focus and `aria-modal`. Use it for destructive confirmations instead of `window.confirm` in new code.

## Testing rules

- Engine and utility logic belongs in `src/tests/*.test.ts`. Use `src/tests/builders.ts` (`makeYearlyClimate`, `makePlanet`, `makeExoplanetDataset`) for deterministic fixtures and `src/tests/fixtures.ts` for the real snapshots.
- Boundary rules get explicit tests on both sides of each threshold (see `src/tests/reasoning.test.ts`).
- End-to-end flows live in `e2e/`. Prefer `data-testid` selectors already present; add one only when no stable accessible selector exists. Tests must pass in both `desktop-chromium` and `mobile-chromium` projects, or explicitly `test.skip` with a reason tied to `testInfo.project.name`.
- Do not weaken tests to match a bug. If a test fails, decide whether the code or the expectation is wrong and record the decision.

QA captures live in `docs/screenshots/final/` (1440×900, 1366×768, 390×844; recapture with `node scripts/capture-screenshots.mjs final` while `npm run preview` serves a fresh `dist/`).

## Git and hygiene

- Keep commits scoped and descriptive. Do not commit `dist/`, `node_modules/`, `.cache/`, `test-results/`, screenshots or environment files (they are git-ignored).
- Keep the repo free of secrets (`sk-`, tokens, `.env`). The app needs none.
- Do not add a README badge or metric you have not verified.

## Definition of done for a change

1. `npm run typecheck`, `npm run lint`, `npm test` pass.
2. If UI/data logic changed: `npm run build && npm run test:e2e` pass (desktop and mobile).
3. Documentation that describes the changed behaviour is updated (`README.md` or `docs/*`).
4. No new placeholder, no new unverified statistic, no untranslated user-facing string.
