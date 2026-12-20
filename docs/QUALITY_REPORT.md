# Quality Report — Definitive ASTRION (Earth & Space Observatory)

**Date of verification:** 2026-12-20  
**Branch / build:** `integration/definitive-astrion` branched from `main` at `3cfd33f` (backup tag `checkpoint-pre-merger`); Version B base + supplied navy brand identity + Evidence read-aloud + QA reports.  
**Environment:** macOS (darwin), Node.js v26.15.1, npm 11.21.3, Vitest 5.1.2 (jsdom), Playwright 1.66.1 / Chromium, production build served by `vite preview` at `127.0.0.1:4173`.

This report records what was actually executed on the final tree, including the negative results encountered and the remaining limitations. Detailed per-file test coverage lives in [TEST_REPORT.md](TEST_REPORT.md); the consolidation decisions live in [CONSOLIDATION_REPORT.md](CONSOLIDATION_REPORT.md).

---

## 1. Verdict

**Ready for hackathon demonstration and static submission**, within the limits in §7.

- All required checks pass on the final tree: data validation, strict typecheck, lint, **127 unit tests in 8 files**, production build, and **75 Playwright tests passed with 5 intentional skips and 0 failures** across desktop and mobile projects.
- Export, external-network-unavailable and API-failure probes pass with the bundled snapshot remaining usable and graceful UI states shown.
- Final visual QA covers **46 real browser captures** at 1440×900, 1366×768 and 390×844.
- No scientific formula, threshold, classification rule or dataset snapshot was changed in the consolidation; the engine remains deterministic and template-based, with no external AI, no keys, no telemetry and no new dependencies.

---

## 2. Command results (final tree)

| Check | Command | Actual result |
| --- | --- | --- |
| Data validation | `npm run data:validate` | **Passed** — `All data validation checks passed.` |
| Typecheck | `npm run typecheck` | **Passed** — 0 errors |
| Lint | `npm run lint` | **Passed** — 0 errors, 0 warnings |
| Unit/integration | `npm test` | **8 files passed, 127 tests passed** (0 failed), ~1.9 s |
| Production build | `npm run build` | **Passed** — `tsc --noEmit` + `vite build` in 409 ms |
| E2E desktop | `--project=desktop-chromium` | **38 passed, 2 skipped, 0 failed** (40 tests) |
| E2E mobile | `--project=mobile-chromium` | **37 passed, 3 skipped, 0 failed** (40 tests) |
| E2E both | `npm run test:e2e` | **75 passed, 5 skipped, 0 failed** (80 executions), 1.2 min |

**Build output sizes (final build):**
- App entry `index-KEgbX6JT.js`: 389.63 kB (121.50 kB gzip)
- CSS `index-U6ww_ZBz.css`: 111.94 kB (22.71 kB gzip)
- Recharts chunk: 492.71 kB (136.40 kB gzip)
- Lazy Three.js chunk `three.module-DHv_YzkG.js`: 708.19 kB (182.99 kB gzip; fetched only for the 3D globe)
- `dist/assets/brand/astrion-mark.svg`, `dist/icons/favicon.svg`, `dist/data/*.json`, fonts and `.nojekyll` are present in `dist/`.

**Data validation highlights:** 12,784 contiguous leap-aware days × 8 cities (0 missing); 6,488 unique planets; missing counts match `missingByField` (radius 50, mass 31, period 358, insolation 605, eqTemp 549); 764 Earth-sized planets under ASTRION's 0.8–1.4 R⊕ definition; 7 TRAPPIST-1 planets; 34 Earth-sized planets at 200–350 K equilibrium temperature; Earth constants and attribution present. Snapshot retrieval timestamps are unchanged (`2026-12-19T06:14:30.975Z` climate, `2026-12-19T06:07:02.117Z` exoplanets).

**Unchanged surfaces:** `public/data/`, `src/engine/`, `src/services/` and `src/app/store/` have no diff against `3cfd33f`. The only functional code additions are the read-aloud helper/hook and Evidence UI; the rest is brand presentation, metadata and tooling.

---

## 3. End-to-end coverage and the one transient failure

The final `npm run test:e2e` run passed **75 tests, skipped 5, failed 0**. The 5 skips are intentional project-specific skips (downloads run once on desktop; sidebar test desktop-only; two mobile-only checks) and are listed in [TEST_REPORT.md](TEST_REPORT.md) §4. New tests in `e2e/evidence.spec.ts` cover the both-project read-aloud flow with deterministic speech mocks and the disabled fallback when speech APIs are absent. All existing route, engine, data, live-state, export, settings, responsive and scientific assertions passed unchanged.

**Transient failure observed and disclosed:** the first post-change full Playwright run had one failure — the pre-existing `labs.spec.ts` “live retrieval failure shows a warning and keeps the bundled snapshot” test timed out after 15 s waiting for `live-fallback`. The isolated rerun passed (2.6 s), and the subsequent full run passed cleanly (75 passed/5 skipped). The test uses a route-intercepted HTTP 503 with the client's built-in 12 s timeout × 1 retry; the one-off timeout was not reproduced. Root cause was not conclusively established; this is recorded as a residual flakiness risk under heavy parallel load rather than hidden. No assertion was weakened to make it pass.

---

## 4. Export, external-network-unavailable and API-failure checks

### 4.1 External network unavailable

A production preview was driven in Chromium with **all non-localhost requests aborted** (simulating the internet/API path being unavailable while the static host still serves files). Result JSON recorded at the time of run:

| Probe | Result |
| --- | --- |
| Landing loads with bundled assets | Pass — heading visible; local `assets/brand/astrion-mark.svg` returns 200 and contains `#213C72`; `icons/favicon.svg` returns 200 and contains `#F4F0E6` |
| Dashboard weather with external network blocked | Pass — `dashboard-weather-error` visible, status **Unavailable**; bundled “35 years of Indian climate in stripes” still visible |
| Climate “Retrieve live range” with external network blocked | Pass — origin transitions `bundled` → `live-fallback`; `live-error` visible; bundled table still has **35 rows** and keeps Jamshedpur mean **26.3 °C** |
| Space Lab with external network blocked | Pass — catalogue match count **6,488** renders from bundled snapshot |
| Evidence with external network blocked | Pass — guided result computes and exports JSON with classification **supported** |
| Uncaught page errors during these probes | **0** |

### 4.2 Exports (downloads verified to bytes on disk)

| Export | Observed result |
| --- | --- |
| Climate Lab annual CSV | `astrion-climate-jamshedpur-1991-2025-annual.csv`, 3,919 bytes, UTF-8 BOM present, 36 lines, exact header `year,days,mean_temp_c,mean_tmax_c,mean_tmin_c,rainfall_total_mm,rainy_days_ge_2_5mm,temp_complete,precip_complete,temp_missing_days,precip_missing_days,origin` |
| Chart PNG | `annual-meantemp-jamshedpur.png`, 109,012 bytes, valid PNG signature `89 50 4e 47 0d 0a 1a 0a` |
| Evidence table CSV | `astrion-evidence-climate-temperature-trend-has-the-average-temperature-of-jamshedpur-changed-over-1991-.csv`, 939 bytes, 36 lines (header + 35 years) |
| Evidence JSON | `astrion-evidence-climate-temperature-trend.json`, 9,434 bytes, parses as JSON, `id: climate-temperature-trend`, `conclusion.classification: supported` |

Exports also cover daily climate CSV, filtered exoplanet CSV (missing cells blank, not zero), both full-snapshot CSVs and investigation JSON exports in the Playwright suite (`labs.spec.ts`, `evidence.spec.ts`, `pages.spec.ts`). `window.print` is stubbed in tests; print output itself was not PDF-inspected.

### 4.3 API-failure and live-state behaviour (mocked in tests)

- Current weather HTTP 503: bounded timeout/cancellation, visible graceful error, bundled annual table and `bundled` origin untouched; loading/stale/offline/ready states implemented (API payloads stubbed in `e2e/fixtures.ts`; failure overridden in `labs.spec.ts` / `live.spec.ts`).
- Live climate archive HTTP 503: `live-fallback` badge, warning naming HTTP 503, bundled snapshot retained; success mocked with exact ERA5 URL/parameters and updated values, then city change reverts to bundled.
- ISS tracker: off by default; when opted in, mocked verbatim coordinates/altitude render with `aria-pressed` and one labelled Landing-globe marker; switching off removes it. Malformed/out-of-range payloads rejected in unit tests.
- Live data is never imported by the reasoning engine; current weather is labelled model-derived.

---

## 5. Visual QA

Final captures: `node scripts/capture-screenshots.mjs final` against a fresh build/preview, stubbed forecast, fonts/imagery loaded. **46 PNG files**:

- `docs/screenshots/final/desktop-1440/` — 12 routes at 1440×900
- `docs/screenshots/final/laptop-1366/` — 12 routes at 1366×768
- `docs/screenshots/final/mobile-390/` — 12 routes at 390×844
- `docs/screenshots/final/full/desktop-1440/` and `.../full/mobile-390/` — full-page Landing, Dashboard, Climate Lab, Space Lab, Evidence Engine

**Inspection findings:** the redrawn navy geometric-A mark and orbital-O wordmark render clearly on the dark landing header and light workspace rail/drawer; the navy/blue palette is coherent across charts, weather instruments, mini previews and dark scenes; the Evidence explanation card shows the new **Read aloud** control on desktop; landing hero, Earth globe, data strip, dashboard asymmetry, Space Lab dark stage, Climate Lab panels and mobile layouts remain intact; no residual old teal tokens remain except semantic success green. The 1366×768 laptop captures preserve hierarchy with the rail/controls fully visible; mobile captures show the single-column layout and compact drawer header. Automated no-horizontal-overflow checks pass on every route at the Pixel 7 viewport and desktop.

Earlier `before/` and `after/` screenshot sets from ASTRION 2.0 remain in `docs/screenshots/`; the Live Earth defects fixed during that pass are documented in `docs/AI_DEVELOPMENT_LOG.md` §9–§10.

---

## 6. Constraints, privacy and brand traceability

| Constraint | Verification |
| --- | --- |
| ₹0 budget | No new dependencies; all packages open-source; static build deployable on GitHub Pages; no paid API/host/font |
| No keys / secrets / accounts / tracking | No `.env` required; no auth/analytics/cookies; `rg` shows no secrets; optional live endpoints are keyless |
| No fake AI | No model/embedding call in reasoning path; keyword matcher refuses unknown questions; explanations are computed templates; Evidence read-aloud reads on-screen text only |
| Scientific honesty | No thresholds/formulas/snapshots changed; nulls remain missing and render `—`; rainfall sums daily totals; anomalies name baselines; Earth-sized is labelled a working definition; no causal/forecast/habitability claims |
| Supplied logo as primary brand reference | Inline `BrandMark`, `public/assets/brand/astrion-mark.svg` (navy on cream), cream/navy favicon, navy/blue tokens and chart/illustration accents; provenance in `ATTRIBUTION.json`, `ASSET_CREDITS.md`, `public/assets/README.md`, About credits; age-appropriate observatory identity verified in screenshots |
| Attribution | Existing NASA/Open-Meteo/NASA Exoplanet Archive credits retained; brand-mark entry added as team asset; no agency endorsement implied |
| Responsive | Playwright overflow suite passes all routes both projects; 1440/1366/390 captures inspected |
| Accessibility | Semantic landmarks, single `<h1>`, skip link, focus-visible, ARIA states; read-aloud with `aria-pressed`, stop/cancel and disabled fallback; keyboard/pinch globe, reduced-motion, high-contrast, text-size, print CSS |

---

## 7. Limitations and residual risks

1. **Chromium-only automated testing.** Playwright ran Desktop Chrome and Pixel 7 emulation; Firefox and WebKit were not exercised. CSS and Web APIs (WebGL, Web Speech, canvas export) may differ in other browsers.
2. **No formal assistive-technology audit.** Accessibility was checked structurally and through flows, not with screen-reader users or an axe-style scan.
3. **Read-aloud dependence on browser/OS voices.** Web Speech synthesis availability and voice quality vary by browser/OS; some voices may be network-backed services selected by the browser itself. ASTRION sends no text to an ASTRION server, makes no API keyed call for speech, and disables the control gracefully when the API is absent. Tests mock speech synthesis.
4. **Live services are mocked.** Open-Meteo forecast, live archive retrieval and wheretheiss.at behaviour is tested with intercepted payloads matching the real API shapes, including success and failure paths. Actual live availability, CORS/rate limits and payload drift depend on those free external services; failures degrade to bundled data or explicit error/stale states.
5. **Offline nuance.** Core datasets, imagery, fonts and all computations are bundled; the app needs no external API once its static files are served, and was verified with all non-localhost requests blocked. There is **no service-worker/PWA cache**, so the initial page load still requires the static host; lazy route chunks are fetched from that same host on demand.
6. **Visual regression not pixel-diffed.** Screenshots are inspected manually plus automated overflow/route assertions; subtle pixel shifts are not automatically detected.
7. **WebGL/GPU variance.** The Three.js globe was verified in headless Chromium desktop/mobile (`data-earth-mode="webgl"`), with projection math unit-tested and CSS fallback coded; GPU-driver-specific rendering and WebGL-disabled fallback were not separately screenshot-tested.
8. **Snapshot age.** Bundled snapshots were retrieved 2026-12-19; climate and exoplanet values are static regression anchors. Refreshing snapshots changes anchored values and requires updating tests/docs together.
9. **One transient E2E timeout.** As disclosed in §3, one full-suite run had a single timeout in the live-archive failure test; isolated and final full runs passed. Monitor under CI parallel load.
10. **Print output not inspected as PDF.** Print stylesheet exists and print call is stubbed in tests; no actual PDF/print-preview check was performed.
11. **AI audit scope.** The comparison and consolidation were performed by an AI coding agent under human direction; passing checks demonstrate consistency with the documented behaviour and snapshots, not an independent scientific or security audit.

---

## 8. Reproduce

```bash
npm install
npm run data:validate
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
# visual QA (with preview running on 127.0.0.1:4173)
node scripts/capture-screenshots.mjs final
```

The export/offline/API-failure probe described in §4 was run with a local Playwright script against the same preview; its raw result is recorded in the audit workspace output and reproduced in summary form above.
