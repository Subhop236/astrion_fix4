# Submission Checklist — ASTRION

ATLAS Hackathon 2026 · SC5 — Climate and Space Data Explorer

Use this checklist before submitting or demoing. Every item is either verified by a command in this repository or marked clearly as not done.

## 1. Requirements traceability

| # | Requirement | Status | Where to verify |
| --- | --- | --- | --- |
| 1 | Functional, genuinely working app (not a mock) | Done | `npm run build`, `npm run test:e2e` (all routes, flows) |
| 2 | React, TypeScript, Vite, Tailwind, custom CSS tokens, React Router, Lucide, Recharts, Papa Parse, Zustand, localStorage, Vitest, Playwright | Done | `package.json`, `src/`, `e2e/` |
| 3 | ₹0 budget — no paid API, host, package or font | Done | Dependencies are open-source; static build; no paid service referenced |
| 4 | No external LLM API in production; no fake AI | Done | `src/engine/reasoning/`, explanations are templates; the only outbound requests are the optional Open-Meteo live range, Open-Meteo current weather and opt-in ISS tracker |
| 5 | No secrets, no auth, no tracking | Done | No env files needed; no analytics/cookies/accounts |
| 6 | No fabricated data, statistics, testimonials, results or benchmarks | Done | All numbers computed from `public/data/*.json`; Sources page and docs quote only verified values |
| 7 | No non-functional controls or placeholder pages; nav lists only finished routes | Done | `e2e/navigation.spec.ts` covers every route; manual smoke verified controls used in demos |
| 8 | Appropriate asset and licence rights | Done | Fonts OFL via Fontsource (`Manrope`, `Inter`, `IBM Plex Mono`), icons ISC, Three.js MIT, datasets credited; bundled NASA Blue Marble and Black Marble Earth at Night textures and JWST scene recorded with source, creator, rights and modifications in `public/assets/ATTRIBUTION.json`, `docs/DATA_SOURCES.md` §5 and `docs/ASSET_CREDITS.md`; procedural planet visuals are labelled artistic impressions, not photographs; no hot-linked assets |
| 9 | **P0 routes:** `/`, `/dashboard`, `/climate`, `/space`, `/evidence`, `/datasets`, `/sources` | Done | `src/App.tsx`; e2e route coverage |
| 10 | **P1 routes:** `/missions`, `/compare`, `/investigations`, `/learn` | Done | Implemented and in navigation |
| 11 | **P2 routes:** `/settings`, `/about` | Done | Implemented and in navigation |
| 12 | Climate: Open-Meteo ERA5 1991–2025, 8 Indian cities, bundled validated snapshot | Done | `public/data/climate-daily.json`; `npm run data:validate` |
| 13 | Climate: live API optional with fallback status | Done | Climate Lab “Retrieve live range”; e2e mocks success + failure |
| 14 | Climate: anomalies state their baseline; rainfall sums not averaged; no causal claims; no predictions | Done | `docs/SCIENTIFIC_METHODS.md`; `src/engine/statistics/climate.ts`; unit + e2e checks |
| 15 | Space: NASA Exoplanet Archive `PSCompPars` bundled validated snapshot; nulls never zero | Done | `public/data/exoplanets.json`; `src/services/data/repositories.ts`; e2e missing-value check |
| 16 | Space: no habitability claims from Earth size; schematic illustrations only; no photorealistic exoplanet images | Done | Classification rules; TRAPPIST-1 SVG labelled schematic and orbital-timing simulator labelled schematic; procedural planet impressions labelled artistic impressions; e2e asserts no `<img>` in Space Lab |
| 17 | `/evidence`: deterministic transparent reasoning engine (not a disguised AI) | Done | `src/engine/reasoning/*`; badge “Deterministic rules in your browser · no AI model” |
| 18 | Six guided questions; each outputs question, dataset, chart, findings, explanation, evidence, missing info, limitations, classification, citations | Done | `e2e/evidence.spec.ts` iterates all six and asserts these sections |
| 19 | Three explanation levels; English + Hindi | Done | Level group on Evidence; `src/engine/explanations/*`; `reasoning.test.ts`, e2e level test |
| 20 | Optional keyword matcher with honest unsupported response | Done | `matchGuidedQuestion`; e2e checks refusal + routing |
| 21 | ASTRION 2.0 design system: light neumorphic workspace tokens + dark astronomy tokens, Manrope/Inter/IBM Plex Mono locally bundled, restrained motion with reduced-motion override | Done | `src/styles/index.css`, `src/main.tsx` font imports, `docs/ASSET_CREDITS.md` |
| 22 | WCAG AA, focus indicators, reduced motion, loading/empty/error/offline states, no mobile horizontal overflow | Implemented and checked; not formally audited | `e2e/responsive.spec.ts`; `e2e/navigation.spec.ts`; see limitations in `docs/AI_DEVELOPMENT_LOG.md` §6 |
| 23 | Required docs: `README.md`, `AGENTS.md`, `docs/PRODUCT_SPEC.md`, `ARCHITECTURE.md`, `DATA_SOURCES.md`, `SCIENTIFIC_METHODS.md`, `AI_DEVELOPMENT_LOG.md`, `TEST_REPORT.md`, `DEMO_SCRIPT.md`, `SUBMISSION_CHECKLIST.md` | Done | This folder and repository root |
| 24 | GitHub Pages workflow + relative `base` config | Done | `.github/workflows/deploy.yml`, `vite.config.ts` (`base: './'`), `public/.nojekyll` |
| 25 | Authentic AI development log | Done | `docs/AI_DEVELOPMENT_LOG.md` (includes real bugs and corrected test assumptions) |
| 26 | Visual explorer: interactive Three.js spherical Earth globe with locally bundled NASA Blue Marble day texture and Black Marble night-lights texture, lighting/atmosphere, fixed studio lighting plus toggleable approximate live day/night from NOAA solar equations, correct lat/lon orientation, drag inertia, cursor-follow parallax, controlled zoom (buttons/keyboard/pinch)/reset (`Home`/`0`)/focus-on-city/arrow-key rotation, rear markers hidden, non-overlapping interactive markers, optional single verbatim ISS marker, CSS fallback, lazy loading, DPR cap, offscreen/interaction pause, disposal, reduced-motion support | Done | `src/components/EarthVisual.tsx`, `src/components/earthMath.ts`, `src/tests/earthMath.test.ts`, `e2e/live.spec.ts`, `docs/ASSET_CREDITS.md`; used on `/` and `/climate` |
| 27 | Optional live current weather: Open-Meteo forecast (with optional hourly block), model-derived label, never climate evidence, loading/error/offline/stale states, manual + visible-only 10-minute auto refresh, cached 10 minutes; instrument panel (condition scene, wind compass, humidity gauge, sun arc, hourly strip) with compact variant on Dashboard | Done | `src/services/data/liveWeather.ts`, `src/app/useLiveWeather.ts`, `src/components/weather.tsx`; unit tests in `liveData.test.ts`; e2e `live.spec.ts` |
| 28 | Optional ISS tracker: off by default, wheretheiss.at, 30 s visible-only refresh, verbatim values, unavailable/last-known states, no fabricated trajectory, latest verbatim position optionally shown as one labelled marker on the Landing globe | Done | `src/services/data/issClient.ts`, `src/app/useIss.ts`, `src/components/IssTracker.tsx`, `src/pages/Landing.tsx`; unit + e2e tests |
| 29 | Proportional planet comparisons with Earth reference, orbital-timing simulator, discovery timeline, panoramic comparisons with missing-value indicators | Done | `src/components/spaceVisuals.tsx`, `src/pages/Space.tsx`, `src/pages/Compare.tsx` |
| 30 | Team, methodology, asset credits and optional live-service transparency | Done | `src/pages/About.tsx`, `src/pages/Sources.tsx` §5, `src/pages/Settings.tsx` network panel, `docs/ASSET_CREDITS.md`, `public/assets/README.md` |
| 31 | Landing page: edge-to-edge starfield hero with exact headline/support/CTAs, large interactive Earth on the right (parallax, keyboard/pinch, approximate live day/night, opt-in ISS marker), unboxed data strip computed from snapshots, editorial “Our changing Earth” and “Beyond our solar system”, interactive “Think like a scientist” | Done | `src/pages/Landing.tsx`; final captures in `docs/screenshots/final/` |
| 32 | Navigation: landing top bar without sidebar, workspace collapsible icon rail (`astrion:nav`, collapsed below 1440 px, tooltips, mobile drawer), compact toolbar with ⌘K palette over routes + six guided investigations only, minimal footer | Done | `src/components/layout.tsx`, `src/app/store/navigation.ts`, `src/tests/stores.test.ts`, `e2e/navigation.spec.ts` |
| 33 | Exploration pages: asymmetric Dashboard, Climate Lab stripes/heatmap + retained tables/exports, dark Space Lab stage + proportional size strip + orbital-period bars + orbit simulator + retained catalogue, Evidence Engine six cards + dynamic baseline experiment, Missions covers/4-phase stepper, Compare synchronized charts/heatmaps/side-by-side planets, Sources reference library, Datasets explorer/import/export, Learn visual glossary, Investigations previews/detail, compact Settings/About | Done | `src/pages/*.tsx`, `src/components/charts.tsx`, `src/components/spaceVisuals.tsx`, new `aggregateMonthlyByYear` in `src/engine/statistics/climate.ts`; unit + e2e suites |
| 34 | Supplied ASTRION navy geometric-A logo applied as the primary brand reference: inline `BrandMark` (orbit arc, four-point star, planet dots, orbital-O wordmark), standalone SVG, cream/navy favicon, navy/blue tokens, charts, weather, mini previews and illustration accents; provenance recorded | Done | `src/components/layout.tsx`, `public/assets/brand/astrion-mark.svg`, `public/icons/favicon.svg`, `src/styles/index.css`, `public/assets/ATTRIBUTION.json`, `docs/ASSET_CREDITS.md`; final screenshots |
| 35 | Evidence read-aloud adopted from Version A and reimplemented cleanly: browser Web Speech API, on-screen text only, `en-IN`/`hi-IN`, play/stop, cancellation on result/level/language/unmount, graceful disabled fallback, EN/HI labels | Done | `src/utils/readAloud.ts`, `src/app/useReadAloud.ts`, `src/pages/Evidence.tsx`; `src/tests/readAloud.test.ts`; `e2e/evidence.spec.ts` |
| 36 | Consolidation deliverables: audit report, 15-category feature-winner matrix, consolidation report, quality report; final screenshots at 1440×900, 1366×768 and 390×844 | Done | `docs/AUDIT_REPORT.md`, `docs/FEATURE_MATRIX.md`, `docs/CONSOLIDATION_REPORT.md`, `docs/QUALITY_REPORT.md`, `docs/screenshots/final/` |

## 2. Verified commands

Run from the repository root:

```bash
npm run data:validate     # both snapshots valid
npm run typecheck         # no TypeScript errors
npm run lint              # 0 errors, 0 warnings
npm test                  # 127 unit tests pass (8 files)
npm run build             # typecheck + production build succeeds
npm run test:e2e          # Playwright, desktop-chromium + mobile-chromium
```

Latest recorded results are in [TEST_REPORT.md](TEST_REPORT.md).

## 3. Pre-submission manual checks

- [ ] `git status` clean (no `dist/`, `node_modules/`, `.cache/`, `test-results/`, `playwright-report/` staged).
- [ ] Repository contains no secrets or `.env` files.
- [ ] `npm run build` produces `dist/` with `index.html`, `data/climate-daily.json`, `data/exoplanets.json`, `.nojekyll`, bundled fonts.
- [ ] Open `/#/` on the deployed URL; click **Take a guided tour** (or **Start exploring** → Enter Workspace); the Evidence Engine opens on the temperature trend with classification **Supported**.
- [ ] Run each of the six guided questions once on the deployed site and confirm no error state.
- [ ] Refresh on a deep link (`/#/evidence?q=space-earth-sized`) and confirm it restores the result.
- [ ] Download one CSV from Climate Lab and open it to confirm rows and headings.
- [ ] Check the deployed URL on a phone (or responsive mode): no sideways scrolling, drawer opens and closes.
- [ ] Switch Settings → हिंदी; confirm the main headings and a guided result appear in Hindi; switch back.
- [ ] Confirm the GitHub Actions workflow completed successfully and Pages source is set to **GitHub Actions**.

## 4. Deployment checklist (GitHub Pages)

- [ ] Repository pushed to GitHub on `main`.
- [ ] **Settings → Pages → Build and deployment → Source: GitHub Actions**.
- [ ] Workflow `.github/workflows/deploy.yml` run (push or **Run workflow**) succeeded.
- [ ] Site URL opens (`https://<user>.github.io/<repo>/`).
- [ ] `base: './'` and `HashRouter` mean no custom 404 or SPA rewrite configuration is required.

## 5. Known limitations to disclose honestly

These are deliberate or environmental limits, not hidden problems:

- ERA5 data are a ~0.25° gridded reanalysis, not local weather-station measurements; eight Indian cities do not represent India or the globe.
- Classification thresholds are transparent educational conventions, not regulatory or statistical standards.
- Exoplanet catalogue data reflect detection bias and heterogeneous measurement provenance; “Earth-sized” is ASTRION's working definition (0.8–1.4 R⊕).
- The app does not claim habitability, causation or forecasts.
- End-to-end tests ran in Chromium only (desktop and Pixel 7 emulation); no formal screen-reader or cross-browser audit was performed in the build environment.
- The bundled snapshots were retrieved on 2026-12-19; refreshing them may change anchored real-data values and requires updating tests and docs together (`docs/DATA_SOURCES.md` §4).
- `window.confirm` is still used for the Missions “reset all progress” action; other destructive actions (Settings resets, investigation delete/clear) use the accessible in-app confirmation modal.
- In the optional live retrieval path, availability and rate limits are controlled by Open-Meteo's free service; failures are handled gracefully with a visible warning and the bundled snapshot remains usable.
- Current weather is a model-derived Open-Meteo forecast, not a local sensor measurement, and can differ from conditions outside. The ISS tracker depends on the independent community service wheretheiss.at (not NASA); when it is unavailable ASTRION shows an error or last-known state.
- The WebGL globe falls back to a CSS illustration when WebGL is unavailable; the optional live day/night terminator is an approximate NOAA solar calculation, not a measurement; procedural planet visuals are artistic impressions, not real images.
- Playwright specs stub the optional forecast and ISS endpoints in `e2e/fixtures.ts`, so automated tests do not depend on live internet access.
- Evidence read-aloud relies on the browser's Web Speech API. Voice availability and quality vary by OS/browser, and some browser voices may be network-backed services selected by the browser itself; ASTRION sends no text to any ASTRION server and includes a disabled fallback when the API is unavailable. Automated tests mock speech synthesis.

## 6. Submission package contents

- Source code (`src/`, `public/`, `scripts/`, `e2e/`, config files)
- `README.md`, `AGENTS.md`, `docs/`
- `.github/workflows/deploy.yml`
- Lockfile (`package-lock.json`) for reproducible installs
- Final QA screenshots for all 12 routes at desktop (1440×900), laptop (1366×768) and mobile (390×844) plus full-page captures of Landing, Dashboard, Climate Lab, Space Lab and Evidence Engine at desktop and mobile are in `docs/screenshots/final/` (plus earlier before/after sets). They are real browser captures, not mockups; recapture with `node scripts/capture-screenshots.mjs final` against a fresh `npm run preview` if needed.
