# Test Report — ASTRION (definitive build)

**Date of run:** 2026-12-20  
**Build under test:** branch `integration/definitive-astrion` — Version B base (`3cfd33f`) + supplied navy brand identity + Evidence read-aloud + QA tooling/docs.  
**Environment:** macOS (darwin), Node.js v26.15.1, npm 11.21.3, Chromium via Playwright 1.66.1, production build served by `vite preview` at `127.0.0.1:4173`.

All results below are from commands actually executed in this repository on the final tree. Counts and outputs were copied from the run logs. The broader final QA narrative (exports, offline/API-failure probes, visual QA, limitations) is in [QUALITY_REPORT.md](QUALITY_REPORT.md).

---

## 1. Summary

| Check | Command | Result |
| --- | --- | --- |
| Data validation | `npm run data:validate` | **Passed** — all climate and exoplanet checks |
| Type check | `npm run typecheck` | **Passed** — 0 errors |
| Lint | `npm run lint` | **Passed** — 0 errors, 0 warnings |
| Unit tests | `npm test` | **127 passed** in 8 files (0 failed) |
| Production build | `npm run build` | **Passed** — `tsc --noEmit` + `vite build`; app entry `index-KEgbX6JT.js` 389.63 kB (121.50 kB gzip), `index-*.css` 111.94 kB (22.71 kB gzip), charts chunk 492.71 kB (136.40 kB gzip), lazy-loaded Three.js chunk 708.19 kB (182.99 kB gzip, fetched only for the 3D globe) |
| End-to-end (desktop) | `npx playwright test --project=desktop-chromium` | **38 passed, 2 skipped, 0 failed** (40 tests) |
| End-to-end (mobile) | `npx playwright test --project=mobile-chromium` | **37 passed, 3 skipped, 0 failed** (40 tests) |
| End-to-end (both projects) | `npm run test:e2e` | **75 passed, 5 skipped, 0 failed** (80 test executions) |
| Visual QA | Playwright screenshots | **46 final captures**: 12 routes × 3 viewports (1440×900, 1366×768, 390×844) + full-page views of 5 showcase routes at desktop and mobile — see §5 |

---

## 2. Data validation (`npm run data:validate`)

**Climate — `public/data/climate-daily.json`**
- Schema version 1; dates `1991-01-01` → `2025-12-31`; 12,784 contiguous, unique calendar days; every year has 365/366 days (leap-aware).
- 8 cities with aligned daily arrays; zero missing days in the shipped snapshot.
- Values are finite numbers or `null`; `tmin ≤ tmean ≤ tmax`; precipitation non-negative.
- `retrievedAt` recorded (`2026-12-19T06:14:30.975Z`); `model = era5`; Open-Meteo attribution present.

**Exoplanets — `public/data/exoplanets.json`**
- 6,488 unique planet rows, full field set on every row, numeric fields are finite numbers or null.
- No non-positive radii or periods.
- `missingByField` matches the data: radius 50, mass 31, period 358, insolation 605, eqTemp 549 (plus uncertainty and distance/stellar-temp counts recorded in the snapshot).
- Earth-sized working definition (0.8–1.4 R⊕) selects **764** planets; **TRAPPIST-1** has **7** planets; **34** of the 764 Earth-sized planets have an equilibrium temperature in 200–350 K.
- Earth reference constants present (1 R⊕, 1 M⊕, 365.256 d, 255 K); retrieval recorded (`2026-12-19T06:07:02.117Z`); source table `PSCompPars`.

Result line: `All data validation checks passed.`

No snapshot was modified during the consolidation.

---

## 3. Unit tests (`npm test` → Vitest 5.1.2, jsdom)

```
Test Files  8 passed (8)
     Tests  127 passed (127)
  Duration  ~1.9 s
```

| File | Tests | What it covers |
| --- | --- | --- |
| `src/tests/statistics.test.ts` | 24 | Mean/median/SD, OLS regression, t-critical values and 95% CI, moving average; annual/monthly/seasonal aggregation on real snapshots; rainfall sums (not averaged daily rates); anomalies against stated baselines; trends (per year/per decade/total change/CI); extremes; missing summary; year-range resolution; year × month heatmap cells (`aggregateMonthlyByYear`: complete months, null/hatched incomplete months, out-of-range years); baseline sensitivity of the real-data anomaly |
| `src/tests/exoplanets.test.ts` | 16 | Earth-sized boundary (0.8 and 1.4 R⊕ inclusive), null handling, filter combinations, catalogue summary, method/year counts, histogram, percentiles, TRAPPIST-1 invariants, shorter-than-Earth count, Earth reference row, mass-provenance classification |
| `src/tests/reasoning.test.ts` | 20 | All six guided investigations on real and synthetic fixtures; classification boundary tests on both sides (14/15 years, 0.19/0.2 °C, CI excluding/crossing zero; rainfall <5%/≥5% and <60%/≥60% shared years; baseline 0.14/0.15/0.29/0.30 °C and 69%/70% consistency; Earth-sized; TRAPPIST-1; shorter-period missing cases); explanations for EN/HI × 3 levels containing no hard-coded numbers; keyword matcher including examples and refusals; changing only the baseline period changes the anomaly and classification |
| `src/tests/services.test.ts` | 16 | Formatting helpers (en-IN grouping, signed numbers, percent, uncertainty, missing → —, dates, slugify); `dataUrl` base handling; repository validation, caching and error paths; Open-Meteo URL construction, response parsing, live success/failure/fallback and retry-cache reset |
| `src/tests/stores.test.ts` | 10 | Preferences defaults, persistence and `applyPreferencesToDocument`; investigation save/dedupe/rename/notes/remove/clear; activity recents cap and clear; compare store; navigation rail collapse toggle persisted under `astrion:nav`; data store ensure/retry/error flows with mocked repositories |
| `src/tests/liveData.test.ts` | 22 | Open-Meteo forecast URL builder (required variables plus optional hourly block, units, coordinates, timezone, no API key); `parseCurrentWeather` rounding, metadata and null preservation; optional hourly parsing (rounding, nulls kept, absent block omitted, 48-point cap); malformed-payload rejection; WMO weather-code mapping and EN/HI labels; compass direction helpers; wheretheiss.at endpoint, ISS payload parsing/validation/out-of-range rejection and coordinate formatting; asset URL resolution (no network calls) |
| `src/tests/earthMath.test.ts` | 15 | Equirectangular Earth texture coordinates and unit-sphere vectors for all eight cities; Y-rotation/X-tilt orientation centred on India; front/rear marker visibility; default view shows all eight cities spread across the visible disc without stacking; focus-on-city orientation; zoom clamping; great-circle (haversine) city distances; approximate day/night math: longitude wrapping, solstice/equinox subsolar latitude, UTC time-of-day longitude, unit sun vector and alignment of the sun direction with the projected subsolar point |
| `src/tests/readAloud.test.ts` | 4 | Read-aloud script contains only the displayed question, classification label, conclusion and explanation; Hindi text preserved and blank fragments omitted; BCP 47 tags `en-IN` / `hi-IN`; Web Speech availability detection and graceful false when `speechSynthesis` / `SpeechSynthesisUtterance` are absent |

Deterministic fixtures (`src/tests/builders.ts`) are used for boundary tests; real-snapshot tests (`src/tests/fixtures.ts`) act as regression anchors for the shipped data.

---

## 4. End-to-end tests (Playwright)

**Projects**
- `desktop-chromium` — Desktop Chrome viewport.
- `mobile-chromium` — Pixel 7 device profile (412 × 915).

**Specs (40 tests per project → 80 executions)**

| Spec | Tests | Coverage |
| --- | --- | --- |
| `e2e/navigation.spec.ts` | 6 | Every route renders one `<h1>` with no console or page errors; unknown route shows not-found with recovery link; `/evidence-engine` redirects to `/evidence`; skip link focuses main content without changing route; landing top bar exposes Explore/Climate/Space/Investigations/Resources, Enter Workspace opens the workspace and the collapsible rail exposes all main sections and toggles; data status chip reports bundled snapshots ready |
| `e2e/evidence.spec.ts` | 8 | Runs all six guided questions and checks classification (`data-classification`), real computed findings, missing-information/limitations/sources sections, explanation text, evidence-table rows, chart SVG and next-question control; city change updates the question/result; explanation level changes wording and persists across reload while classification stays; keyword matcher refuses an unrelated question and routes a rainfall question; **read-aloud (mocked Web Speech) verifies `aria-pressed`, spoken text/language `en-IN`→`hi-IN`, stop, language-switch cancellation and unmount cancellation; unsupported-browser read-aloud renders disabled with an explanatory label**; save → rename → notes → export one/all JSON → print → reload persistence → reopen → delete with modal; clear-all cancel and confirm |
| `e2e/labs.spec.ts` | 6 | Climate Lab: bundled origin chip, 35-row annual table, computed values, ≥ 4 charts; annual and daily CSV downloads with exact headers and 36 / 12,785 lines; mocked live Open-Meteo success (request URL parameters, origin `live`, updated values, city switch reverts to bundled); mocked HTTP 503 failure (warning, `live-fallback`, bundled values retained). Space Lab: match count 6,488, Earth-sized count 764, pagination, TRAPPIST-1 quick filter (7 planets), combining quick filters, reset, Earth-sized filter, search for a planet with missing values shows `—`, filtered CSV export has no zero-filled missing cells; URL-driven TRAPPIST-1 selection and no `<img>` elements |
| `e2e/pages.spec.ts` | 12 | Datasets: provenance and counts, climate summary CSV (280 rows) and exoplanet CSV (6,488 rows) headers; local CSV import preview and clear; header-less CSV error. Compare: city table with real figures, tab switching to periods and planets with Earth reference and chart, changing city updates URL/table and link to classified rainfall comparison. Missions: draft save, 20-character completion requirement, completion status, mission switch, reload persistence, reopen. Learn: glossary count, search, empty-result message, category filter, expand/collapse. Settings: language switch updates `<html lang>` and Hindi heading, level/text size/contrast/motion applied to `<html>` and stored in `astrion:preferences`, reload persistence; resets with cancel/confirm for preferences, investigations, missions and recents verified across pages. Landing CTA opens guided demo; dashboard summary; Sources formulas/thresholds; About honesty copy |
| `e2e/responsive.spec.ts` | 3 | Zero horizontal overflow (`scrollWidth − clientWidth ≤ 1`) on all routes at the project's viewport; mobile drawer opens, navigates and closes; on mobile, charts in the rainfall evidence result stay within the viewport |
| `e2e/live.spec.ts` | 5 | Climate Lab weather instrument panel shows the mocked forecast (ready state, temperature, model-derived disclaimer, hourly strip), stays separate from the historical analysis and globe markers (hover + click on the Delhi marker) change the city/URL/select/weather; Dashboard compact weather panel and refresh control; ISS tracker is off by default and, after opting in, shows the mocked latitude/longitude/altitude with `aria-pressed` and places a labelled marker on the Landing globe that disappears when switched off; the globe reaches `data-earth-mode="webgl"`, enables approximate live day/night (`data-earth-lighting="live"`, `aria-pressed`) and handles arrow/zoom keyboard controls without errors; mocked HTTP 503 forecast shows the graceful error while the bundled annual table and origin remain intact |

**Skips (intentional, tied to project name in the spec):**

| Test | Skipped on | Reason |
| --- | --- | --- |
| `labs.spec.ts` › Climate Lab › exports annual and daily CSV files… | mobile | Download content is identical across viewports; run once to keep the suite fast |
| `pages.spec.ts` › Datasets page › shows dataset provenance… and exports both snapshots as CSV | mobile | Same reason |
| `navigation.spec.ts` › desktop navigation exposes all main sections | mobile | Sidebar is desktop-only; mobile uses the drawer |
| `responsive.spec.ts` › mobile navigation menu opens… | desktop | Mobile-only behaviour |
| `responsive.spec.ts` › chart and table regions stay inside the viewport on mobile | desktop | Mobile-only check |

**Definitive-consolidation changes to the suite (2026-12-20)**
- Added `src/tests/readAloud.test.ts` (4 tests) and two `e2e/evidence.spec.ts` tests (mocked speech flow and unsupported fallback). No existing assertion was weakened; all scientific checks, thresholds and anchors are unchanged.
- The two new e2e tests run on both projects, raising the suite from 76 to 80 executions.

**Test-isolation notes**
- Each Playwright test gets a fresh browser context, so `localStorage` starts empty.
- `e2e/fixtures.ts` is a shared Playwright fixture (auto-applied) that stubs `https://api.open-meteo.com/v1/forecast**` and `https://api.wheretheiss.at/**` with deterministic responses, so the optional live panels never depend on internet access. Tests override these routes when exercising failure states; the Climate Lab ERA5 archive route is also mocked in `labs.spec.ts`. No real network call is made by the test suite.
- The read-aloud e2e tests install deterministic `speechSynthesis` / `SpeechSynthesisUtterance` mocks or remove them via `addInitScript`, so they do not depend on host voices.
- `window.print` is stubbed in the Evidence export/print test to avoid opening a print dialog.

---

## 5. Visual QA (definitive build)

Final captures were made with `scripts/capture-screenshots.mjs final` against a fresh `npm run build` + `npm run preview` at `127.0.0.1:4173`, with the optional forecast stubbed and fonts/imagery loaded. The script writes:

- `docs/screenshots/final/desktop-1440/` — all 12 captured routes at 1440×900
- `docs/screenshots/final/laptop-1366/` — all 12 captured routes at 1366×768
- `docs/screenshots/final/mobile-390/` — all 12 captured routes at 390×844
- `docs/screenshots/final/full/desktop-1440/` and `.../full/mobile-390/` — full-page captures of Landing, Dashboard, Climate Lab, Space Lab and Evidence Engine

That is **46 PNGs**. The final set was opened and inspected: the navy geometric-A mark and orbital-O wordmark render correctly on the dark landing and light workspace rail/drawer; the navy/blue palette is consistent across charts, weather panels, mini previews and controls; the Evidence explanation card shows the new **Read aloud** control on desktop; the mobile views have no overflow and the 1366 laptop view preserves hierarchy and the collapsible rail. Earlier `before/` and `after/` sets remain in `docs/screenshots/` for history. Recapture with:

```bash
npm run build && npm run preview   # terminal 1
node scripts/capture-screenshots.mjs final   # terminal 2 (optional route filter as 3rd arg)
```

Previous ASTRION 2.0 layout refinements and Live Earth captures are documented in `docs/AI_DEVELOPMENT_LOG.md` §9–§10 and [QUALITY_REPORT.md](QUALITY_REPORT.md).

---

## 6. Verified real-data values used as regression anchors

From the shipped snapshots (also asserted in unit and e2e tests):

- Climate: 12,784 days, 8 cities; Jamshedpur mean annual temperature 26.3 °C and mean annual rainfall 1,233.6 mm; Ranchi 1,338.1 mm/year; temperature trend for Jamshedpur 1991–2025: +0.31 °C/decade, 95% CI +0.19 to +0.42, total fitted change +1.04 °C; warmest year 2016 (27.3 °C), coolest 1992 (25.6 °C); baseline 1991–2020 mean 26.2 °C; recent 2014–2025 anomaly +0.46 °C with 11 of 12 years above baseline.
- Exoplanets: 6,488 planets; 50 missing radius, 549 missing equilibrium temperature, 358 missing period; 764 Earth-sized (0.8–1.4 R⊕); 723 Earth-sized with equilibrium temperature (148–6,911 K, median 910 K); 34 in 200–350 K; 590 of 764 masses from `M-R relationship`; TRAPPIST-1 has 7 planets (periods 1.51–18.77 d, flux 0.14–4.15 S⊕, equilibrium temperature 171.7–397.6 K); 3 of the 5 suggested planets have periods shorter than 365.256 d.

If the snapshots are refreshed these values change; update tests, docs and the Sources page together (see `docs/DATA_SOURCES.md` §4).

---

## 7. Not covered / limitations of this report

- Automated end-to-end tests were run in Chromium only (desktop profile and Pixel 7 emulation). Firefox and WebKit were not run in this environment.
- No formal screen-reader testing or automated axe-style accessibility scan was performed; accessibility checks were structural (roles, names, states, focus, reduced-motion handling) and flow-based. The Evidence read-aloud is tested with deterministic speech mocks; actual voice availability/quality depends on the user's browser/OS, and some browser voices may be network-backed services chosen by the browser.
- Live Open-Meteo forecast, live climate-range retrieval and ISS responses are tested with intercepted payloads of the same shape as the real APIs; live availability is never required by the app or the tests.
- Visual regression is not automated; responsiveness is checked via horizontal-overflow measurements and mobile-project flows, and screenshots are inspected manually (not pixel-diffed).
- WebGL rendering of the Three.js globe was inspected in headless Chromium in both desktop and mobile contexts; GPU/driver-specific rendering and WebGL-disabled fallback were verified by code inspection and unit tests of the projection math, not separately screenshot-tested with WebGL disabled.
- The optional globe day/night terminator is an approximate NOAA solar calculation for illustration only, not a measurement, and is never an input to any weather, climate or reasoning calculation.
- Error states for failed bundled-dataset loading are exercised in unit tests of the repository/store (mocked rejections); end-to-end tests do not simulate a missing bundled file.

Final verification narrative, export/offline/API-failure checks and remaining limitations are in [QUALITY_REPORT.md](QUALITY_REPORT.md).

---

## 8. Reproduce

```bash
npm install
npm run data:validate
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e     # starts `vite preview` if not already running on 127.0.0.1:4173
```

To run one project: `npx playwright test --project=desktop-chromium` or `--project=mobile-chromium`.
