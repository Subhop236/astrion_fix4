# Audit Report — ASTRION build comparison

**Prepared:** 2026-12-20  
**Context:** ATLAS Hackathon 2026 · SC5 — Climate and Space Data Explorer · Team The Disruptors 404  
**Subject:** two independent ASTRION submissions supplied together for consolidation into one definitive application.

---

## 1. Scope and method

Both archives were extracted to separate temporary workspaces (the original archives were never modified), served locally and inspected as running applications. The audit combined:

1. **Static inspection** — file inventory, build artefacts, dependencies, dataset shape, data-provenance metadata, tests and documentation in each archive.
2. **Runtime inspection** — both apps served locally (Version A on `127.0.0.1:5180`, Version B on `127.0.0.1:5174`), opened route by route in headless Chromium; every visible page/control was enumerated and screenshotted at desktop 1440×900, laptop 1366×768 and mobile 390×844 where applicable.
3. **Interactive probes** — Playwright scripts exercised navigation, theme/language/text-size/contrast/motion settings, TTS read-aloud, exports (CSV, JSON, PNG), save/reopen investigation, Compare tabs, Missions flows, Datasets pagination/search/import, and deliberate out-of-scope questions.
4. **Automated verification of Version B** — the repository's own validation, typecheck, lint, unit, build and end-to-end suites were executed from the clean baseline `3cfd33f` before any changes.
5. **Visual review** — clean captures of every screen were inspected for hierarchy, readability, consistency, responsiveness and brand fit against the supplied ASTRION logo reference.

No claim in this report rests on README promises alone: build-only claims were checked against the running product and the archive contents.

---

## 2. What each version is

| | **Version A** | **Version B (baseline `3cfd33f`, ASTRION 2.0 + Live Earth)** |
| --- | --- | --- |
| Archive contents | `README.md`, minimal `package.json`, `server.mjs` (2.1 KB static server), `public/index.html` (3.37 MB single compiled bundle), two JSON datasets | Complete maintainable repository: `package.json` + lockfile, `src/` (React 19 + TypeScript 6 + Vite 8 + Tailwind 4), `public/`, `scripts/`, `e2e/`, `src/tests/`, `docs/`, config files |
| Source available | No — compiled single-file React bundle only | Yes — modular TypeScript source with typed engine, components, pages and stores |
| Tests in archive | None (the About page claims a Vitest suite, but no test files, runner config or source exist in the archive) | 123 unit tests in 7 files + Playwright suite across desktop and mobile projects + data-validation script |
| Climate snapshot | Monthly aggregates for 8 Indian cities (`climate_india_era5.json`) | Daily ERA5 records: 12,784 contiguous days (1991-01-01 → 2025-12-31) × 8 cities × 4 variables, 0 missing days, with request URLs and `retrievedAt` |
| Exoplanet snapshot | 420 planets bundled from 6,438 archive matches (`exoplanets_nasa_pscomppars.json`), selection rule not documented | 6,488 unique planets from NASA Exoplanet Archive `PSCompPars`, with uncertainties, missing-value counts, Earth reference constants and attribution |
| Provenance / licence file | None in archive (attribution text in UI only) | `public/assets/ATTRIBUTION.json`, `docs/ASSET_CREDITS.md`, `docs/DATA_SOURCES.md`, in-app `/sources` and `/datasets` |
| Branding | Dark observatory-first shell, pink/teal glow accents, generic orbital logo | Cohesive hybrid: dark cinematic landing + light neumorphic scientific workspace; teal orbit-square mark (not the supplied logo) |

---

## 3. Version A — verified findings

### 3.1 What works (captured at runtime)

- The compiled app served cleanly on `127.0.0.1:5180` with **zero page errors** across 13 inspected sections: Dashboard, Workspace, Climate Lab, Space Lab, Evidence Engine, Datasets, Sources & Methods, Missions, Compare Studio, My Investigations, Learning Hub, Settings, About.
- Working settings: dark/light theme, English/Hindi language switch, three text sizes, high contrast, reduced-motion mode — all applied to `<html>` and persisted.
- **Read-aloud (TTS) works** in the Evidence Engine: pressing the read-aloud control created a `speechSynthesis` utterance and reported `speaking: true`. This was the clearest accessibility feature missing from Version B.
- Save-investigation feedback works; personal lab notes persist in local storage.
- CSV and PNG downloads work (e.g. `astrion_climate_delhi_2000_2020.csv`, `astrion_delhi_annual_temp.png`, filtered planet CSV).
- Compare tabs switch; Missions flow advances; Datasets table paginates, filters and exports CSV + JSON.
- Mobile navigation drawer opens; 390 px viewport had **zero horizontal overflow** (`scrollWidth − clientWidth = 0`).

### 3.2 Defects, risks and disqualifiers

1. **Unmaintainable delivery.** The entire application is a 3.37 MB compiled `index.html`; there is no source, test suite, lockfile or component structure to review or fix. The About page's claim of a Vitest suite could not be substantiated from the archive.
2. **Fake-AI behaviour on unsupported input.** Asking an out-of-scope question — *“What is the weather on Mars tomorrow?”* — produced **“Verdict: Partially supported”** with exoplanet radius evidence (e.g. `Radius (vs Earth) 0.532 R⊕`). This violates the project's core scientific-honesty rule: the app must refuse questions outside its guided set rather than dress up unrelated data as a verdict.
3. **Automatic live API calls on load and on demand.** On startup the app fetched Open-Meteo forecast data for cities and exposed a **“Sync Live API”** control, making live external availability part of the default experience rather than an explicit, optional action.
4. **Optional API-key telemetry.** The app references a NASA APOD API key option, which conflicts with the ₹0 / no-key / no-account constraint and is unnecessary for the core scientific questions.
5. **Truncated, unexplained data subset.** Only 420 of 6,438 matched exoplanets are bundled, and the UI advertises “420 confirmed exoplanets (from 6,438 archive matches)”. The reduction rule is undocumented in the archive, so users cannot verify whether key populations (e.g. TRAPPIST-1, Earth-sized) are fairly represented; no uncertainty fields are surfaced.
6. **Coarse climate resolution.** Only monthly climate records are bundled, so daily extremes, rainy-day counts, missing-day completeness and daily completeness checks are impossible; rainfall totals and anomalies cannot be recomputed from daily values.
7. **Intrusive page transition.** A full-screen 2-second transition overlay runs on navigation, slowing exploration and masking perceived responsiveness.
8. **Dense, text-heavy presentation.** The landing/workspace opens with long paragraphs and three laboratory cards; typography and spacing are workable but heavy, with pink/glow accents that clash with the supplied navy ASTRION identity. Visual hierarchy is weaker than Version B's editorial landing and workspace instrument panels.
9. **No visible missing-value or limitation framework.** Unsupported/missing results are not consistently framed with limitations, missing information and classification rules as in the B engine; the HTML bundle contains no test-verified thresholds or data-validation script.

### 3.3 Verdict on Version A

Version A is a credible built demo with genuine UX ideas — above all **read-aloud** and a broad dark observatory surface — but it ships as an unmaintainable compiled bundle with a scientific-honesty bug, automatic/keyed live calls and a truncated dataset. It cannot be the engineering base for a competition-ready, verifiable product. Its reusable ideas were extracted manually; no code or assets from A's HTML bundle were copied.

---

## 4. Version B — verified findings (baseline `3cfd33f`)

### 4.1 What works (verified by commands and runtime inspection)

- **Data validation:** `npm run data:validate` passed all checks — 12,784 contiguous leap-aware daily records for 8 cities; 6,488 unique exoplanets; missing counts match `missingByField` (radius 50, mass 31, period 358, insolation 605, eqTemp 549); Earth-sized definition selects 764 planets; TRAPPIST-1 has 7 planets; 34 of 764 Earth-sized planets lie in 200–350 K; Earth constants and attribution present.
- **Code quality:** `npm run typecheck` (strict TS 6) and `npm run lint` (ESLint 10) both clean; 123 unit tests passed in 7 files; production build passed; baseline Playwright suite passed **71 tests with 5 intentional skips** across desktop and mobile profiles.
- **Scientific engine:** six guided questions with deterministic classifications (supported / partially supported / not supported / insufficient data), explicit thresholds documented in `Sources.tsx`, `docs/SCIENTIFIC_METHODS.md`, in-result methodology panels and tested on both sides of every boundary in `src/tests/reasoning.test.ts`. Missing values remain `null` and render as `—`; rainfall is summed daily; anomalies always name their baseline; explanations are template functions with no hard-coded numbers and never imply causation, forecast or habitability.
- **Honest custom-question handling:** the readable keyword matcher returns `null` and the UI says **“Not supported”** for unrelated questions, with a clear statement that there is no language model.
- **Climate Lab:** daily ERA5 analysis with OLS trend + 95% CI, 5-year moving average, baseline anomalies, climate stripes, year × month heatmap (incomplete months hatched, not zero), seasonal/monthly/extremes charts, 35-row annual table, CSV exports, interactive Three.js globe city picker, user-triggered live range with graceful fallback, and a clearly separated current-weather instrument panel.
- **Space Lab:** full 6,488-planet searchable/filterable/paginated catalogue with quick filters (Earth-sized, TRAPPIST-1, short/long period, temperate), dark astronomy stage, proportional size comparisons, orbit-timing simulator, discovery-method/year charts, Earth reference row, filtered CSV export and no `<img>` elements (procedural impression illustrations labelled as such).
- **Evidence Engine:** six-card visual library, experiment setup controls, **dynamic baseline experiment** that recomputes anomaly, classification and explanation as valid baseline windows are switched, three explanation levels, computed findings, evidence table with CSV export, missing information, limitations, sources, save/print/JSON/copy actions. **R²** is already computed in the engine and shown in the Advanced explanation and documented on Sources.
- **Research workspace:** Compare Studio (two cities, two periods, planets with Earth row, synchronized charts and shared-scale monthly heatmaps), five Missions with four-phase Predict → Explore → Analyse → Conclude flow and persisted notebook, My Investigations (search, sort, rename, notes, reopen, export, print, confirmed delete/clear), Datasets explorer with pagination/unit switching/CSV downloads/local CSV import preview, Learn glossary, Sources reference library, Settings and About.
- **Live data done safely:** opt-in ISS tracker (off by default, verbatim values, 30 s visible-only refresh), keyless Open-Meteo forecast current weather with loading/ready/stale/offline/error states, 10-minute cache and visible-only auto-refresh, and a user-triggered live climate-range retrieval that falls back to bundled data with a warning. All live data is excluded from scientific evidence.
- **Interactive globe:** Three.js Earth with bundled NASA Blue Marble day texture + Black Marble night-lights, fixed studio lighting by default, optional approximate NOAA live day/night toggle, cursor parallax, drag inertia, zoom/pinch/keyboard controls, reset, city markers hidden on the far side, optional single verbatim ISS marker, CSS fallback, DPR cap, offscreen/interaction pause and disposal.
- **Responsive & accessible shell:** landing top bar, collapsible workspace rail (collapsed by default below 1440 px, persisted), mobile drawer, ⌘K search palette, skip link, single `<h1>` per route, focus-visible styling, ARIA states, reduced-motion handling, print stylesheet, English/Hindi for every user-facing string, and zero horizontal overflow on all routes in Playwright.
- **Visual quality:** cohesive hybrid identity — cinematic starfield landing with data-backed editorial sections, and a calm light scientific workspace with neumorphic instrument cards, strong typographic hierarchy, dark space stage for Space/Compare showcases, and restrained motion. Clearly more premium and consistent than Version A.

### 4.2 Gaps and opportunities identified

1. **Brand identity did not match the supplied logo.** The mark, favicon, theme accents and chart palette used a teal orbit-square design, while the team-supplied ASTRION logo is a **deep navy geometric A** with an orbit arc rising to a four-point star, a slingshot orbit with crescent, planet dots, and a wordmark with an orbital O. This was the most visible unresolved requirement.
2. **No read-aloud on Evidence results.** Version B had strong bilingual/level/accessibility support but lacked the Web Speech read-aloud that Version A had working.
3. **Residual teal accents** remained hard-coded in charts, the weather panel, glove controls, mini previews and scene gradients after any palette change — these needed systematic replacement to make the navy/blue identity coherent.
4. **Documentation and QA artefacts** were anchored to the pre-unification state (123 tests, before/after screenshots at two viewports, no audit/feature-matrix/consolidation/quality report set). These needed refreshing after the unification changes.

---

## 5. Side-by-side evidence summary

| Probe / check | Version A | Version B (baseline) |
| --- | --- | --- |
| Source code in archive | None (3.37 MB compiled `index.html`) | Full `src/`, `e2e/`, `scripts/`, `docs/` |
| Automated tests in archive | 0 visible (About claims Vitest) | 123 unit tests (7 files) + 71 passed / 5 skipped e2e |
| Data validation script | None | `npm run data:validate` passes all checks |
| Climate granularity | Monthly, 8 cities | Daily, 12,784 days × 8 cities, 0 missing |
| Exoplanets | 420 of 6,438 matched rows, no uncertainties | 6,488 planets, uncertainties + missing counts |
| Out-of-scope question | “Partially supported” with planet-radius evidence (defect) | “Not supported”, explicit refusal |
| Live API behaviour | Automatic forecast fetch + “Sync Live API” + APOD key option | Optional explicit actions; graceful fallback + states |
| Read-aloud (TTS) | Works | Absent |
| Earth globe | Three.js day/night globe + controls | Three.js Blue/Black Marble, studio/live lighting, parallax, keyboard/pinch, ISS marker, fallback, tests |
| Brand vs supplied logo | Dark/pink/teal, generic mark | Premium hybrid shell, but teal orbit-square mark |
| Mobile overflow at 390 px | 0 px | 0 px (Playwright across routes) |
| Console/page errors | None observed in interactive run | None in e2e |
| Export coverage | CSV/PNG verified in interactive probe | CSV/JSON downloads verified in e2e; PNG via ChartFrame |
| Documentation suite | Minimal README | README + 9 docs + attribution manifest |

---

## 6. Conclusion and baseline decision

**Version B is the definitive engineering base.** It is the only version with maintainable source, reproducible validated snapshots, a rigorous deterministic reasoning engine, automated tests on both sides of every scientific threshold, honest refusal behaviour, resilient optional live data, strong accessibility and a more cohesive premium interface.

**Version A's best ideas were carried across selectively:**

- **Adopted:** read-aloud for Evidence results — reimplemented cleanly on the Web Speech API with language-matched speech (`en-IN` / `hi-IN`), play/stop state, graceful disabled fallback, cancellation on content change/language switch/unmount, and unit + e2e coverage.
- **Already present / verified:** R² is computed by the engine, unit-tested, shown in the Advanced explanation and documented in Sources — no duplicate implementation needed.
- **Discarded:** A's fake-AI custom-question behaviour, compiled-only bundle, 420-planet subset, monthly-only climate snapshot, automatic/keyed live API calls, API-key telemetry, 2-second page-transition overlay, hard-coded Solar System reference rows without bundled provenance, and pink/teal visual accents.
- **Improved on B:** brand mark, favicon, theme/chart palette, illustration accents and attribution were updated to the supplied navy ASTRION logo; Evidence gained read-aloud; the screenshot pipeline now captures 1440×900, 1366×768 and 390×844; audit, feature-matrix, consolidation and quality reports were added; existing docs and counts were refreshed.

The consolidation details, architecture and exact change inventory are in `docs/CONSOLIDATION_REPORT.md` and `docs/FEATURE_MATRIX.md`; the final verification results are in `docs/QUALITY_REPORT.md`.

---

## 7. Audit limitations

- Runtime browser checks were Chromium-only (Playwright Desktop Chrome and mobile emulation); Firefox/Safari were not exercised.
- TTS verification used the browser's Web Speech API surface (Version A live probe; definitive build with deterministic speech mocks plus unsupported fallback). Actual voice quality depends on the user's OS/browser voices.
- Live external services (Open-Meteo forecast/archive, wheretheiss.at) were exercised through deterministic stubs of the real payload shapes for repeatability, with graceful failure paths tested; live internet availability is never required by core features.
- Screenshot and layout inspection is visual/manual plus automated horizontal-overflow checks, not pixel-diff regression.
- Both archives' snapshots are frozen public data retrieved 2026-12-19; no fresh external data download was performed during this audit.
