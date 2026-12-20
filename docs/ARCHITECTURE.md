# Architecture — ASTRION

## 1. Overview

ASTRION is a fully static single-page application. There is no server, database or runtime AI service. At build time it ships two validated JSON snapshots and the application bundle; at runtime the browser loads the snapshots (from the same origin), performs all computation locally and stores user state in `localStorage`.

```
public/data/*.json ──► repositories.ts (fetch + validate + cache) ──► useDataStore (Zustand, non-persisted)
                                                                          │
                                                          ┌───────────────┴───────────────┐
                                                          ▼                               ▼
                                                engine/statistics/*            engine/space/*
                                                          │                               │
                                                          └───────────────┬───────────────┘
                                                                          ▼
                                                  engine/reasoning/*  (6 guided investigations + rules)
                                                                          │
                                                  engine/explanations/* (EN/HI × beginner/student/advanced)
                                                                          ▼
                                                 pages/* (React 19, charts, tables, exports)

localStorage keys (persisted): astrion:preferences · astrion:investigations · astrion:activity · astrion:compare
```

## 2. Technology stack

| Layer | Choice | Notes |
| --- | --- | --- |
| UI | React 19 | Function components and hooks only |
| Language | TypeScript ~6.0 | `strict`, `verbatimModuleSyntax`, `noUnusedLocals`, `noUnusedParameters` |
| Build | Vite 8 | `base: './'`, static output in `dist/` |
| Styling | Tailwind CSS v4 via `@tailwindcss/vite` + 2.0 tokens in `src/styles/index.css` | No CDN; fonts bundled with `@fontsource-variable/manrope` (display), `@fontsource-variable/inter` (UI) and `@fontsource/ibm-plex-mono` (measurements) |
| Routing | React Router 7 `HashRouter` | Works on static hosts and sub-paths; no server rewrites needed |
| State | Zustand 5 | Persisted stores use `version: 1` and `partialize` |
| Charts | Recharts 3 wrapped in `ChartFrame` | Shared colours, PNG export, role="img" labels |
| CSV | Papa Parse | Parsing imported previews and formatting exports (exports built by `downloadText`) |
| Icons | lucide-react | Decorative icons use `aria-hidden="true"` |
| Optional speech | Browser Web Speech API (`speechSynthesis` / `SpeechSynthesisUtterance`) | Evidence result read-aloud; feature-detected, disabled gracefully when absent, never used as a data source |
| Unit tests | Vitest 5 + jsdom + Testing Library | `src/tests/*.test.ts` |
| E2E tests | Playwright 1.66 | `e2e/*.spec.ts`, two projects: desktop-chromium, mobile-chromium (Pixel 7) |
| Lint | ESLint 10 flat config | TypeScript, react-hooks, react-refresh |
| CI/deploy | GitHub Actions + GitHub Pages | `.github/workflows/deploy.yml` |

## 3. Source layout

```
src/
  App.tsx                     Routes, lazy page loading, error boundary, dataset bootstrap, preference side-effects
  main.tsx                    Pre-paint preference application; font and CSS imports
  app/
    hooks.ts                  useOnlineStatus, usePageTitle, useDebounced, etc.
    store/
      preferences.ts          language, explanationLevel, textSize, contrast, motion (+ hasHydrated)
      data.ts                 async dataset status; ensureClimate/ensureExoplanets/retryClimate/retryExoplanets; resetDataStore
      investigations.ts       saved reports CRUD + notes/rename
      activity.ts             recent items + favorites
      compare.ts              compare selections
      navigation.ts           workspace rail collapsed state (astrion:nav)
      index.ts                re-exports
    useLiveWeather.ts         visibility-aware forecast refresh/cache
    useIss.ts                 opt-in ISS polling
    useReadAloud.ts           Web Speech play/stop hook with graceful fallback and unmount cancel
  components/
    layout.tsx                LandingTopBar, workspace rail (collapsible), MobileDrawer, ⌘K CommandPalette, DataStatusChip, BrandMark, skip link
    ui.tsx                    PageHeader, Card helpers, Callout, Badge, ClassificationBadge, Modal, EmptyState, ErrorState, LoadingBlock, SegmentedControl, Toggle, useUi()
    controls.tsx              CitySelect, YearSelect, PlanetCombobox (searchable picker), etc.
    charts.tsx                ChartFrame + chart wrappers (Recharts)
    glossary.tsx              Glossary term tooltips/links
    EarthVisual.tsx           lazy Three.js globe with Blue Marble + Earth at Night textures, CSS fallback, city and optional ISS markers
    earthMath.ts              pure equirectangular → sphere projection, marker visibility and approximate solar-direction math
    spaceVisuals.tsx          PlanetVisual, PlanetSizeComparison, OrbitSimulator
    weather.tsx               WeatherIcon + WeatherPanel (loading/ready/stale/offline/error)
    IssTracker.tsx            opt-in ISS position panel
  data/
    glossary.ts               24 terms across climate, space, statistics, scientific method
    missions.ts               5 missions with steps and prompts
  engine/
    statistics/core.ts        mean, sum, median, minMax, sample SD, OLS regression, t critical value, 95% CI, moving average, percent difference
    statistics/climate.ts     annual/monthly/seasonal aggregation, anomalies, trend, extremes, missing summary, range slicing
    space/exoplanets.ts       Earth-sized definition, filters, summaries, method/year counts, histogram, percentiles, Earth comparison
    reasoning/shared.ts       guided metadata, citations, helpers
    reasoning/climateInvestigations.ts   3 climate investigations + classification + findings + charts
    reasoning/spaceInvestigations.ts     3 space investigations + classification + findings + charts
    reasoning/index.ts        runGuidedInvestigation dispatcher, default requests, keyword matcher
    explanations/helpers.ts   language/level helpers, formatting
    explanations/climate.ts   EN/HI × 3 levels templates for the climate investigations
    explanations/space.ts     EN/HI × 3 levels templates for the space investigations
  pages/                      One component per route (lazy-loaded)
  services/data/
    dataUrls.ts               dataUrl() using import.meta.env.BASE_URL
    assets.ts                 assetUrl(), bundled texture/scene constants
    repositories.ts           fetch + structural validation + in-memory cache; resetDatasetCaches()
    openMeteoClient.ts        buildArchiveUrl, fetchLiveClimate (optional live ERA5 retrieval), parse/validate response
    liveWeather.ts            keyless Open-Meteo forecast: URL builder, parser, cache, timeout/cancellation
    issClient.ts              wheretheiss.at position client: validation, cache, timeouts
  styles/index.css            Tailwind import, theme tokens, base styles, component classes, print styles
  types/                      Shared types for climate, exoplanets, reasoning, stores
  utils/                      format.ts (en-IN formatting, missing values → —), download.ts (CSV BOM, PNG export), readAloud.ts (speech script + language/feature helpers)
  tests/                      Vitest suites (including readAloud.test.ts), real-data fixtures, deterministic builders
e2e/                          Playwright helpers, shared live-API stub fixture and six spec files
scripts/                      Node data download and validation scripts
public/data/                  Bundled snapshots (climate-daily.json, exoplanets.json)
public/assets/                Bundled imagery (earth, space), brand/astrion-mark.svg + ATTRIBUTION.json provenance manifest
public/icons/favicon.svg      Navy geometric-A brand mark on cream
public/.nojekyll
```

## 4. Data layer

### 4.1 `dataUrl`
`src/services/data/dataUrls.ts` resolves `data/climate-daily.json` and `data/exoplanets.json` against `import.meta.env.BASE_URL`, so the same build works at `/` or at `/<repo>/`. No component hard-codes `/data/...`.

### 4.2 Repositories
`src/services/data/repositories.ts` fetches each JSON file, runs structural validation (schema version, required arrays, row shapes, non-empty dates) and caches the validated promise in memory. Failures reject with a readable message; `resetDatasetCaches()` clears the cache (used by retry and tests).

### 4.3 Data store
`src/app/store/data.ts` is a non-persisted Zustand store holding `climate`, `exoplanets`, `climateStatus`, `exoplanetStatus` and error messages. `ensureClimate()` and `ensureExoplanets()` are idempotent; `retryClimate()` / `retryExoplanets()` reset the repository cache and reload. `App.tsx` calls both on mount. Pages render `LoadingBlock`, `ErrorState` (with retry) or content.

### 4.4 Live Open-Meteo client
`openMeteoClient.ts` builds a reproducible ERA5 archive URL for the selected city coordinates and year range (`models=era5`, `timezone=Asia/Kolkata`, four daily variables). It validates that returned arrays align with dates and contains only finite numbers or nulls. Live data is never persisted; it exists only in the Climate page state for the current city/range. A failure produces `{ ok: false, error }`, the page shows a warning and sets origin to `live-fallback`, keeping the bundled snapshot.

### 4.5 Optional live clients and hooks
- `liveWeather.ts` + `src/app/useLiveWeather.ts`: keyless Open-Meteo forecast request for the selected city. The client validates the payload, keeps missing values `null`, caches successful responses for 10 minutes and applies a 10 s timeout with `AbortSignal`. The hook fetches on mount/city change, aborts stale requests, refreshes every 10 minutes only while the page is visible, and retains the last successful snapshot as stale on failure.
- `issClient.ts` + `src/app/useIss.ts`: opt-in wheretheiss.at client (off by default). It rejects malformed or out-of-range coordinates, caches for 30 s, refreshes every 30 s only while enabled and visible, and never estimates positions or trajectories. `IssTracker` exposes an optional `onPosition` callback so the Landing page can pass the latest verbatim coordinates to the globe's single labelled ISS marker; no interpolation or orbit path is drawn.
- Neither client logs to the console; failures become UI state. Neither is ever imported by `src/engine/`.
- `liveWeather.ts` also requests an hourly block (`temperature_2m`, `precipitation_probability`, `weather_code`, capped at 48 points) that is kept optional on `CurrentWeather` and drawn as an hourly strip in the weather panel.
- `EarthVisual` renders a Three.js sphere with a custom atmosphere/lighting shader over the locally bundled NASA Blue Marble day texture and NASA Black Marble night-lights texture (night texture optional: if it fails to load the shader keeps its procedural night side). `earthMath.ts` holds the pure equirectangular → unit-sphere projection, marker visibility and approximate NOAA subsolar-point / world sun-direction math. The default lighting is a fixed studio sun; a user-toggled “Day / night” mode recomputes the approximate subsolar point once a minute (and on tab return) and rotates the sun direction with the globe orientation so the terminator stays geographically fixed. Cursor-follow parallax eases toward a target offset only for mouse/pen (never touch or reduced motion), freezes over markers/buttons and while dragging, and is applied identically to the Three.js quaternion and DOM marker projection. The globe also supports drag inertia, clamped zoom via buttons/keyboard/pinch, reset, focus-on-city, arrow-key rotation and a single optional satellite marker (used for the ISS). The module is lazy-loaded, caps device pixel ratio, pauses when offscreen/hidden or while the user interacts, disposes its WebGL resources on unmount and falls back to a CSS globe on context loss or missing WebGL; reduced-motion disables rotation and parallax. A stale effect dependency that caused the canvas context to be lost and fall back right after the texture loaded was fixed during the Live Earth integration (see `docs/AI_DEVELOPMENT_LOG.md` §10).

## 5. Reasoning engine

### 5.1 Deterministic pipeline
For a `GuidedRequest`, `runGuidedInvestigation` in `src/engine/reasoning/index.ts`:

1. Resolves the datasets required by the question (climate, exoplanets, or both).
2. Computes the investigation-specific result with pure functions (`runTemperatureTrend`, `runRainfallComparison`, `runBaselineAnomaly`, `runEarthSized`, `runTrappistDifferences`, `runShorterPeriod`).
3. Each run returns a `GuidedResult`: `id`, `question`, `dataset`, `scope`, `method`, `chart`, `findings[]`, `evidence` (table rows), `missing[]`, `limitations[]`, `classification`, `explanation` (for the requested language and level), `howComputed`, `sources[]` (citations).
4. Explanation text is produced by template functions in `src/engine/explanations/*` that receive the computed values. Templates contain no literal result numbers and do not branch on anything other than inputs, language and level.

The result is a plain serializable object. `Evidence.tsx` renders it and can save it.

### 5.2 No LLM, no hidden state
There is no model, prompt, embedding or network call in the reasoning path. `matchGuidedQuestion(query)` uses ordered keyword rule groups (see `src/engine/reasoning/index.ts`). It returns `{ id, matched, confidence? }` when a rule matches and `null` otherwise. The UI treats `null` as “Not supported”.

### 5.3 Module boundaries
- `engine/*` imports only `types/*` and other `engine/*` modules. It never imports React, stores or services.
- Explanations import only helpers and types, never the reverse.
- `services/*` handles only I/O and validation.
- Pages compose store data + engine results + components.

## 6. State management

| Store | Key | Persisted | Shape (summary) |
| --- | --- | --- | --- |
| `usePreferencesStore` | `astrion:preferences` | yes (v1) | `language` (`en`/`hi`), `explanationLevel` (`beginner`/`student`/`advanced`), `textSize` (`normal`/`large`/`xlarge`), `contrast` (`normal`/`high`), `motion` (`system`/`reduce`), `hasHydrated` |
| `useInvestigationsStore` | `astrion:investigations` | yes (v1) | `items: SavedInvestigation[]`; `save` (dedupes by question + params, updates `updatedAt`), `rename`, `setNotes`, `remove`, `clear` |
| `useActivityStore` | `astrion:activity` | yes (v1) | `recent: RecentItem[]` (capped), `favorites`; `addRecent`, `clearRecent` |
| `useCompareStore` | `astrion:compare` | yes (v1) | Last used compare selections (cities/periods/planets) |
| `useDataStore` | — | no | Datasets, statuses, errors, retry actions |

`main.tsx` applies saved preferences (`lang`, `data-text-size`, `data-contrast`, `data-motion`) to `<html>` before React renders, so there is no flash of the wrong theme. `App.tsx` keeps the attributes in sync with the store and updates `document.documentElement.lang`.

Storage is wrapped so that unavailable or corrupt storage falls back to defaults. Reset actions live in Settings and require confirmation in a `Modal`.

## 7. Routing and layout

- `HashRouter` in `main.tsx`/`App.tsx`. URLs look like `…/#/evidence?q=climate-temperature-trend&city=delhi`.
- Pages are lazy-loaded with `React.lazy` and a `Suspense` fallback (`LoadingBlock`), keeping the initial bundle small. Recharts is split into a separate chunk.
- An error boundary wraps the routed content and offers a reload/home action.
- `AppShell` provides a desktop sidebar (≥ `lg`) and a mobile top bar + drawer. The drawer closes on navigation and Escape.
- The skip link (“Skip to main content”) calls `preventDefault()`, focuses `#main-content` and scrolls to it. It deliberately does not change the hash, because the hash is the router.
- Breadcrumb-free pages use `PageHeader` with a single `<h1>`; `usePageTitle` sets `document.title` per route.

## 8. Accessibility

- Global `:focus-visible` outline using the accent colour.
- Segmented controls are button groups with `aria-pressed`; selects have explicit labels; modals use `role="dialog" aria-modal="true"`, Escape to close and overlay click.
- Chart frames expose `role="img"` with an `aria-label` containing the plain-language summary; the same summary appears as visible text.
- Wide tables sit inside `.scroll-area` (`overflow-x-auto`, focusable region with a label).
- Reduced motion: transitions and animations are disabled under `html[data-motion="reduce"]` and `@media (prefers-reduced-motion: reduce)`.
- High contrast: `html[data-contrast="high"]` strengthens borders and text colours.
- Read-aloud on Evidence results: the explanation card exposes a `Read aloud` / `Stop` button with `aria-pressed`; it reads only the visible question, localized classification, conclusion and explanation via `speechSynthesis` with `en-IN` / `hi-IN`, cancels when the result, level or language changes and on unmount, and renders as a disabled control with an explanatory label when the browser has no speech synthesis. It is presentation-only and never affects computation.
- Print stylesheet hides navigation, buttons and controls (`.no-print`).

## 9. Build, performance and hosting

- `npm run build` runs `tsc --noEmit` then `vite build`.
- Output: `dist/index.html`, hashed JS/CSS assets, fonts, and `dist/data/*.json` copied from `public/`.
- Recharts is isolated in a `charts` chunk (~490 kB raw / ~136 kB gzip); app code ~444 kB raw / ~135 kB gzip; data snapshots are fetched on demand and cached in memory.
- No environment variables or secrets are needed at build or runtime.
- `.github/workflows/deploy.yml` installs with `npm ci`, runs typecheck and unit tests, builds and deploys `dist/` with `actions/deploy-pages`. `public/.nojekyll` is copied to `dist/` to prevent Jekyll processing.

## 10. Testing architecture

- `src/tests/statistics.test.ts` — statistics primitives and climate aggregations against real snapshots and exact anchors.
- `src/tests/exoplanets.test.ts` — filters, Earth-sized, TRAPPIST-1 and summary invariants.
- `src/tests/reasoning.test.ts` — all six investigations, classification thresholds on both sides, explanation levels/languages, keyword matcher.
- `src/tests/services.test.ts` — formatting, `dataUrl`, repository validation/caching/errors, Open-Meteo URL/parse/fallback.
- `src/tests/stores.test.ts` — preferences, investigations, activity, compare and data store behaviour with mocked repositories.
- `e2e/navigation.spec.ts` — every route renders without console/page errors, 404 recovery, redirect, skip link, navigation, data status chip.
- `e2e/evidence.spec.ts` — all six guided questions, level switching, keyword matcher, read-aloud with mocked speech and unsupported fallback, save/rename/notes/export/print/reopen/delete.
- `src/tests/liveData.test.ts` — forecast URL/parser/WMO codes/compass helpers, ISS validation/formatting, asset URL resolution.
- `src/tests/readAloud.test.ts` — read-aloud script composition (visible content only, Hindi/blank handling), BCP 47 language tags, Web Speech availability and fallback.
- `e2e/fixtures.ts` — shared Playwright fixture stubbing the optional forecast and ISS endpoints for hermetic, offline-capable runs (`helpers.ts` provides `collectErrors`, routes and `openRoute`).
- `e2e/labs.spec.ts` — Climate Lab tables/exports, mocked live success and failure; Space Lab counts, filters, pagination, missing values, filtered export, schematic check.
- `e2e/live.spec.ts` — mocked current weather states, globe marker city selection, opt-in ISS tracker behaviour and its Landing-globe marker, WebGL globe initialisation, approximate live day/night toggle and keyboard controls.
- `e2e/pages.spec.ts` — Datasets exports and CSV import, Compare Studio, Missions, Learn glossary, Settings persistence and resets, Landing/Dashboard/Sources/About.
- `e2e/responsive.spec.ts` — no horizontal overflow on every route at both viewports, mobile menu, chart bounds on mobile.
