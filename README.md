# ASTRION — Earth & Space Observatory

**Scientific Intelligence & Discovery Lab**  
**ATLAS Hackathon 2026 · SC5 — Climate and Space Data Explorer · Team The Disruptors 404**

ASTRION turns real public climate and exoplanet datasets into charts, computed evidence and plain-language explanations for Grade 9–12 students. It runs entirely in the browser from bundled, validated snapshots — no login, no paid API, no external AI service, no cost to run.

- **Climate:** 12,784 days (1991–2025) of ERA5 daily data for 8 Indian cities — Jamshedpur, Ranchi, Mumbai, Delhi, Chennai, Kolkata, Bengaluru, Nagpur — from the Open-Meteo Historical Weather API. An optional, user-triggered button retrieves a live range; if it fails, the bundled snapshot stays on screen and says so.
- **Space:** 6,488 confirmed exoplanets from NASA Exoplanet Archive `PSCompPars` (TAP). Missing values are shown as missing and never treated as zero. No habitability claims. Illustrations are labelled schematic; there are no photorealistic exoplanet images.
- **Guided Evidence Engine (`/evidence`):** six guided questions answered by a **deterministic, transparent reasoning engine** — not a chatbot. Each result shows the question, dataset, chart, computed findings, explanation at three levels, evidence table, missing information, limitations, a classification (*supported*, *partially supported*, *not supported*, *insufficient data*) and citations. English and Hindi throughout, plus optional **read-aloud** of the on-screen question, classification, conclusion and explanation using the browser's Web Speech API (`en-IN` / `hi-IN`; stops on demand, on language/result change and on leaving the page; disabled gracefully when unsupported).
- **Brand identity:** the supplied ASTRION logo is redrawn as a clean SVG — a navy geometric **A** with a double outline, orbit arc rising to a four-point star, slingshot orbit and planet dots, paired with an orbital-**O** wordmark and the navy/blue observatory palette (light `#1E3A72`, dark glow `#86BCF7`) across controls, charts and illustrations.
- **ASTRION 2.0 observatory experience:** a near-full-screen cinematic landing with a realistic Three.js spherical Earth (bundled NASA Blue Marble day texture and Black Marble night-lights texture, lighting, atmosphere and day/night shading, India-centred, cursor-follow parallax, draggable with inertia, zoom buttons/pinch, keyboard controls, reset, optional approximate live day/night toggle, city markers hidden when on the far side, optional ISS marker, CSS/WebGL fallback, lazy-loaded and paused offscreen). Inside the workspace, a collapsible icon rail (compact by default on laptops, persisted under `astrion:nav`), compact toolbar and a ⌘K search palette cover routes and the six guided investigations only.
- **Visual explorer:** proportional planet size comparisons, procedural planet impressions (labelled artistic illustrations) and a schematic orbital-timing simulator on the Space Lab and Compare Studio; climate stripes, year × month heatmaps and a dynamic baseline-reference line in the Evidence Engine.
- **Optional live weather:** keyless Open-Meteo forecast data on the Dashboard and Climate Lab — current temperature, feels-like, condition, humidity, wind compass, precipitation, sunrise/sunset arc, a 24-hour hourly strip, loading/error/offline/stale states, manual refresh and a 10-minute refresh while visible. It is model-derived, cached for 10 minutes, and **never** used as evidence in the reasoning engine.
- **Optional ISS tracker:** off by default behind an explicit toggle on the Landing page; reads the independent wheretheiss.at API every 30 seconds only while enabled and visible, shows latitude, longitude, altitude, velocity and timestamp verbatim, and when enabled also places a labelled marker at the returned coordinates on the Landing globe. It never estimates a trajectory.
- **Extras:** Compare Studio (synchronized dual-city charts, shared-scale monthly heatmaps, side-by-side planets with proportional/zoomed modes and measurement bars), Missions (visually distinct covers, four-phase Predict → Explore → Analyse → Conclude stepper, collapsible notebook), My Investigations (saved reports with chart previews, notes, rename, reopen, export, print), Datasets (provenance, completeness, filterable explorer with units and pagination, CSV exports, local CSV preview with Papa Parse), Sources & Methods (reference library with searchable formulas, thresholds, worked examples, limitations and asset credits), Learn (visual glossary with diagrams), Settings (language, level, text size, contrast, motion, local data controls), About (team **The Disruptors 404**, methodology and credits).

> ASTRION is an educational tool. It does not claim causation from local trends, does not predict the future, and does not claim that any planet is habitable. Current weather describes conditions now and is never evidence of long-term climate change; procedural planet visuals are artistic impressions, not photographs.

---

## Quick start

Requirements: **Node.js 22+** (developed and verified on Node 26.15.1) and npm.

```bash
npm install
npm run dev          # http://127.0.0.1:5173
```

Production build and local preview:

```bash
npm run build        # type-checks, then builds dist/
npm run preview      # http://127.0.0.1:4173
```

The build is fully static and uses relative asset paths (`base: './'`) with hash routing (`HashRouter`), so `dist/` works from any sub-path — including GitHub Pages project sites — and can be hosted for ₹0.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server on `127.0.0.1:5173` |
| `npm run build` | `tsc --noEmit` then `vite build` into `dist/` |
| `npm run preview` | Serves `dist/` on `127.0.0.1:4173` |
| `npm run typecheck` | TypeScript strict check |
| `npm run lint` | ESLint 10 flat config |
| `npm test` | Vitest unit/engine/store/service tests |
| `npm run test:e2e` | Playwright end-to-end tests (desktop + mobile Chromium); needs `npm run build` first |
| `npm run data:climate` | Re-downloads the ERA5 climate snapshot from Open-Meteo |
| `npm run data:exoplanets` | Re-downloads the PSCompPars snapshot from the NASA TAP service |
| `npm run data:validate` | Validates both snapshots in `public/data/` |
| `npm run data:all` | Runs the three data scripts in order |

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Landing — edge-to-edge starfield hero with the interactive Three.js Earth (parallax, drag, pinch/keyboard zoom, studio or approximate live day/night, opt-in ISS marker), unboxed data strip, editorial “Our changing Earth”, “Beyond our solar system” TRAPPIST-1 comparison, “Think like a scientist” claim → evidence → conclusion, opt-in ISS tracker and minimal sources footer |
| `/dashboard` | Asymmetric 12-column workspace — interactive climate-stripes explorer, current weather and selected city, annual temperature chart, TRAPPIST-1/Earth comparison, recents, current mission and saved findings |
| `/climate` | Climate Lab — compact controls, dominant annual climate chart with trend/moving-average/anomaly controls, climate stripes, monthly climate heatmap, seasonal/monthly/extreme charts, current-weather instrument panel (labelled separately), globe city explorer, CSV exports and optional live Open-Meteo retrieval |
| `/space` | Space Lab — dark astronomy stage (TRAPPIST-1 or selected planet) with real measurements, proportional size strip, schematic orbit simulator, plus the full searchable, filterable, paginated catalogue and exports |
| `/evidence` | Evidence Engine — interactive experiment workspace with a six-card visual investigation library; the baseline question is a signature dynamic experiment that switches valid baseline periods and recomputes the real anomaly, classification and explanation |
| `/compare` | Compare Studio — synchronized two-city comparison with shared-scale monthly heatmaps, two periods, and side-by-side planet rendering with proportional/zoomed scale and measurement bars |
| `/investigations` | My Investigations — saved reports with chart previews, computed findings, notes, rename, reopen, export JSON, print and clear |
| `/missions` | Five classroom missions with distinct cover artwork, a four-phase Predict → Explore → Analyse → Conclude flow, collapsible notebook and persisted progress |
| `/datasets` | Dataset library, completeness metadata, filterable/sortable explorer with unit switching and pagination, CSV downloads, local CSV import preview (Papa Parse) |
| `/sources` | Reference library — providers and coverage, searchable formulas and methodology, worked examples, classification thresholds, limitations and asset credits |
| `/learn` | Visual guide to explanation levels and conclusions, chart-reading checks, and a searchable glossary where each term has a small diagram |
| `/settings` | Language (English/हिंदी), explanation level, text size, contrast, motion, local data reset |
| `/about` | What ASTRION is and is not, scientific principles, team (The Disruptors 404), build methodology, credits and licences |
| anything else | Helpful not-found page with working links |

`/evidence-engine` redirects to `/evidence`. All routes are implemented; there are no placeholder pages.

## Project structure

```
public/data/            bundled validated snapshots (climate-daily.json, exoplanets.json)
public/assets/          locally bundled imagery + brand/astrion-mark.svg + ATTRIBUTION.json / README.md (source, creator, rights, modifications)
public/icons/           favicon (navy geometric-A mark on cream)
scripts/                reproducible download + validation scripts; QA screenshot capture script
src/
  App.tsx, main.tsx     router, error boundary, lazy pages, preference bootstrap
  app/                  hooks and Zustand stores (preferences, data, investigations, activity, compare, navigation)
  app/useLiveWeather.ts, useIss.ts, useReadAloud.ts   live-data and read-aloud hooks (visibility-aware refresh, cancellation)
  components/           UI primitives, layout (top bar + icon rail + search palette), charts, EarthVisual + earthMath (Three.js globe), spaceVisuals, weather, IssTracker
  data/                 static learning content (glossary, missions)
  engine/
    statistics/         OLS regression, 95% CI, moving average, aggregations, anomalies
    space/              exoplanet filters, Earth-sized definition, summaries
    reasoning/          guided investigations, classification rules, keyword matcher
    explanations/       deterministic template explanations (English + Hindi, 3 levels)
  pages/                one file per route
  services/data/        repository + validation, data/asset URL helpers, Open-Meteo live client, liveWeather, issClient
  styles/               Tailwind v4 theme + custom CSS tokens
  types/                shared TypeScript types
  utils/                formatting, download and read-aloud text helpers
  tests/                Vitest suites, fixtures, builders
e2e/                    Playwright specs (desktop-chromium + mobile-chromium)
docs/                   product, architecture, data, methods, audit, feature matrix, consolidation, quality report, AI log, test report, demo, checklist
docs/screenshots/       before/after and final QA captures (desktop 1440, laptop 1366, mobile 390)
```

## Data and licences

| Dataset | Source | Attribution / licence |
| --- | --- | --- |
| Climate daily (1991–2025, 8 Indian cities) | [Open-Meteo Historical Weather API](https://open-meteo.com/en/docs/historical-weather-api) with `models=era5` | “Weather data by Open-Meteo.com” (CC BY 4.0). ERA5: “Contains modified Copernicus Climate Change Service information.” Neither Open-Meteo nor ECMWF endorses ASTRION. |
| Exoplanets | [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu/) `PSCompPars` via TAP | “Data from the NASA Exoplanet Archive, California Institute of Technology.” The archive does not endorse ASTRION. Publicly available archive data; cite the archive and original references. |
| Globe textures | NASA EOSDIS GIBS / NASA Earth Observatory Blue Marble (`BlueMarble_ShadedRelief_Bathymetry`, equirectangular) and NASA Earth at Night — Black Marble 2016 (equirectangular) | NASA media guidelines; credit NASA. Illustrative textures only; no endorsement implied. |
| Space scene | JWST NIRCam “Cosmic Cliffs” in the Carina Nebula (NGC 3324) | NASA, ESA, CSA, STScI. Decorative illustration only; no endorsement implied. |
| Brand mark | `BrandMark` in `src/components/layout.tsx`, `public/assets/brand/astrion-mark.svg`, `public/icons/favicon.svg` | Vector redraw of the team-supplied ASTRION logo reference (deep-navy geometric A with orbit arc, four-point star, planet dots and orbital-O wordmark); decorative identity only, never data. |
| Procedural visuals | Planet renders, mission covers, weather scenes, gauges and charts | Original illustrations generated in the browser; MIT with the source. Planets are artistic impressions, not photographs. |
| Current weather (optional live) | [Open-Meteo Forecast API](https://open-meteo.com/en/docs) — keyless, no SDK | “Weather data by Open-Meteo.com” (CC BY 4.0). Model-derived, not sensor observations; never used as evidence. |
| ISS position (optional, opt-in) | [wheretheiss.at](https://wheretheiss.at/) `satellites/25544` | Independent community service, not NASA. Values shown verbatim and also used for one labelled Landing-globe marker while enabled; no trajectory estimation. |

Conventions for rainy days (≥ 2.5 mm) and within-year seasons follow the India Meteorological Department (IMD). Full details, query text, retrieval timestamps, missing-value counts and visual asset provenance are in [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md), [docs/ASSET_CREDITS.md](docs/ASSET_CREDITS.md), [public/assets/ATTRIBUTION.json](public/assets/ATTRIBUTION.json) and in the app at `/#/sources`.

Fonts are bundled via `@fontsource-variable/manrope`, `@fontsource-variable/inter` and `@fontsource/ibm-plex-mono` (SIL Open Font License 1.1) — no runtime font CDN. Icons are from `lucide-react` (ISC licence). Three.js (`three`, MIT) renders the interactive globe; Recharts (MIT) renders SVG charts.

## Documentation

- [docs/AUDIT_REPORT.md](docs/AUDIT_REPORT.md) — forensic comparison of the two supplied ASTRION builds
- [docs/FEATURE_MATRIX.md](docs/FEATURE_MATRIX.md) — 15-category feature-winner matrix with retain/improve/discard decisions
- [docs/CONSOLIDATION_REPORT.md](docs/CONSOLIDATION_REPORT.md) — how the definitive architecture and brand were consolidated
- [docs/QUALITY_REPORT.md](docs/QUALITY_REPORT.md) — final build, test, export/offline/API-failure and visual QA results with limits
- [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md) — problem, users, routes, features, non-goals
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — stack, module map, data flow, state, routing, accessibility
- [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md) — sources, retrieval scripts, snapshots, licences, missing data
- [docs/SCIENTIFIC_METHODS.md](docs/SCIENTIFIC_METHODS.md) — formulas, conventions and every classification threshold
- [docs/ASSET_CREDITS.md](docs/ASSET_CREDITS.md) — visual asset credits, rights, modifications, photo vs illustration
- [docs/AI_DEVELOPMENT_LOG.md](docs/AI_DEVELOPMENT_LOG.md) — how AI was used to build ASTRION, including real bugs found and fixed
- [docs/TEST_REPORT.md](docs/TEST_REPORT.md) — verified test commands, counts and results
- [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) — timed walkthrough for judges
- [docs/SUBMISSION_CHECKLIST.md](docs/SUBMISSION_CHECKLIST.md) — requirements traceability and pre-submission checks
- [docs/screenshots/final/](docs/screenshots/final/) — final Playwright captures of all 12 routes at **desktop 1440×900, laptop 1366×768 and mobile 390×844**, plus full-page captures of Landing, Dashboard, Climate Lab, Space Lab and Evidence Engine at desktop and mobile
- [AGENTS.md](AGENTS.md) — working agreement for AI coding agents in this repository

QA screenshots can be recaptured against a running `npm run preview` (127.0.0.1:4173) with `node scripts/capture-screenshots.mjs final` (optional second argument filters routes, e.g. `landing,climate`) — the script writes the 1440/1366/390 viewports and full-page showcase captures under `docs/screenshots/final/`.

## Deploying to GitHub Pages (₹0)

The repository includes `.github/workflows/deploy.yml`. On every push to `main` it installs with `npm ci`, runs the type check and unit tests, builds, and publishes `dist/` with GitHub Pages Actions.

1. Create a GitHub repository and push this project to the `main` branch.
2. On GitHub open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Push (or run the workflow manually from the **Actions** tab). The site appears at `https://<user>.github.io/<repo>/`.
4. Open the site and check `/sources`, the Evidence Engine and a CSV download.

Why it works from a sub-path: Vite builds with `base: './'`, the app uses `HashRouter` (URLs look like `…/#/evidence?q=space-earth-sized`), every bundled data file is resolved through `dataUrl()` using `import.meta.env.BASE_URL`, and `public/.nojekyll` prevents Jekyll from stripping files. No custom 404 page is needed because only `index.html` is ever requested.

Alternatives that also cost ₹0: Netlify, Cloudflare Pages, Vercel Hobby, or any static file server — upload the contents of `dist/`.

## Refreshing the bundled data

```bash
npm run data:climate      # ~8 requests to Open-Meteo, then writes public/data/climate-daily.json
npm run data:exoplanets   # one TAP request to the NASA Exoplanet Archive
npm run data:validate     # structural + plausibility checks
```

The scripts fail loudly on incomplete years, missing days or misaligned rows, and they never invent values. The app works offline from the snapshot in `public/data/`; the live Open-Meteo button on `/climate` is optional and degrades gracefully.

## Privacy

Everything runs in the browser. Preferences, saved investigations, notes, mission progress and recent items are stored in `localStorage` on the user's device and can be cleared from `/settings`. Imported CSV files are parsed locally and never uploaded. There are no analytics, cookies, trackers, accounts, or secrets in the repository. All bundled data and imagery work offline; the only outbound requests are the three optional live lookups (Open-Meteo live climate range on explicit click, Open-Meteo current weather on the Dashboard and Climate Lab, and the opt-in ISS tracker), each with visible loading, error, offline and last-known states.
