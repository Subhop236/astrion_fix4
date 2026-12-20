# Consolidation Report — Definitive ASTRION

**Date:** 2026-12-20  
**Branch:** `integration/definitive-astrion` (branched from `main` at `3cfd33f`)  
**Backup:** tag `checkpoint-pre-merger` at `3cfd33f`; `main` and all earlier tags are untouched; the original `ASRultra.zip` archives were never modified.  
**Inputs:** Version A (single-file compiled delivery) and Version B (ASTRION 2.0 + Live Earth repository) — see [AUDIT_REPORT.md](AUDIT_REPORT.md) and [FEATURE_MATRIX.md](FEATURE_MATRIX.md).

---

## 1. Decision

Version B was selected as the sole engineering base. The definitive application is a **single coherent product** built by evolving that codebase — not a merge of two page sets. Version A's one clearly superior feature (Evidence read-aloud) was reimplemented cleanly inside B's architecture; everything else from A was either already present in a stronger form or discarded.

No duplicate routes, navigation systems, stores, reasoning engines or design languages were introduced. `src/engine/`, `public/data/`, `src/services/`, `src/app/store/` and all scientific thresholds are **unchanged**.

---

## 2. Architecture retained (single source of truth)

| Layer | Definitive implementation | Consolidation outcome |
| --- | --- | --- |
| Shell & navigation | `src/components/layout.tsx` — landing top bar, collapsible workspace rail (`astrion:nav`), mobile drawer, ⌘K palette, skip link, footer | Kept B's single shell. A's sidebar/transition overlay not imported. |
| Routes | 13 lazy routes + `/evidence-engine` redirect + not-found page (`src/App.tsx`) | Kept B's route map unchanged; no A route names or duplicate pages. |
| Reasoning engine | `src/engine/reasoning/*` — six guided investigations, deterministic rules, keyword matcher returning `null` outside the six | Kept B untouched. A's custom-question verdict logic discarded. |
| Explanations | `src/engine/explanations/*` — EN/HI × 3 levels, template functions of computed inputs | Kept B untouched. A's prose not copied. R² was already computed and shown at Advanced level. |
| Data & statistics | `src/engine/statistics/*`, `src/engine/space/*`, `src/services/data/repositories.ts` | Kept B untouched. Daily ERA5 (12,784 days × 8 cities) and 6,488-planet NASA snapshot retained; A's monthly/420-planet subsets discarded. |
| State | Zustand persisted stores (`astrion:preferences`, `astrion:investigations`, `astrion:activity`, `astrion:compare`, `astrion:nav`) + non-persisted data store | Kept B unchanged. |
| Live data | Optional Open-Meteo current weather, explicit live climate-range retrieval with fallback, opt-in ISS tracker | Kept B unchanged; no automatic/keyed A calls. |
| Visuals | Three.js `EarthVisual` + `earthMath`, procedural `spaceVisuals`, Recharts via `ChartFrame` | Kept B; colours aligned to the supplied navy brand. |
| Testing | Vitest (engine, stores, services, projection math, read-aloud helper) + Playwright desktop/mobile | B's suites retained and extended; no A tests existed. |

**Dependencies:** no packages added or removed. Everything remains ₹0, keyless and static.

---

## 3. Brand consolidation — supplied ASTRION logo applied

The team-supplied logo reference is a deep-navy geometric **A** with a double outline, an orbit arc rising to a four-point star, a slingshot orbit with a crescent, five planet dots beneath the base plus two dots to the right, and a wordmark whose **O** is an orbital ring with a central dot. The definitive app now follows that identity instead of B's teal orbit-square.

| Surface | Change |
| --- | --- |
| Inline mark | `BrandMark` in `src/components/layout.tsx` redrawn as vector SVG: nested A strokes, orbit arc + four-point star, slingshot orbit + crescent, seven planet dots, and a wordmark built as `ASTR` + orbital-ring `O` + `N`, with the existing “Earth & Space Observatory” subtitle. Light surface tone `#1D386C`; dark cosmos tone `#EAF2FF` with ice-blue soft subtitle. `compact` mode hides the wordmark; screen-reader label `ASTRION` retained via `sr-only`. |
| Standalone asset | `public/assets/brand/astrion-mark.svg` — navy `#213C72` mark on cream `#F4F0E6` tile (128 × 128 viewBox). |
| Favicon | `public/icons/favicon.svg` — cream `#F4F0E6` rounded tile with the navy geometric-A mark (64 × 64). |
| Theme tokens | `src/styles/index.css`: light accent `#1e3a72` (strong `#152c58`), secondary `#3c66a8` (strong `#294d86`); dark/high-contrast accent `#17356f` (strong `#0d224c`); dark glow `#86bcf7`; space blue `#7aa9ec`; high-contrast, landing hero, top-bar and primary/glow button gradients updated; cosy landing/space radial glows shifted from teal to navy/blue. |
| Charts & illustrations | `src/components/charts.tsx` `CHART_COLORS` accent `#234A8C`, accent2 `#5B84C4`; `Evidence.tsx` mini previews and baseline experiment; `weather.tsx` sparkline/gauges; `Landing.tsx` sparkline/gradient/highlight (`#c3d8ff`); `EarthVisual.tsx` live day/night toggle; `Compare.tsx`, `Space.tsx`, `Learn.tsx`, `Missions.tsx` illustration accents. Semantic green/amber/red status colours were retained. |
| Provenance | `public/assets/ATTRIBUTION.json` gained a `brand-mark` entry; `docs/ASSET_CREDITS.md`, `public/assets/README.md` and the About credits sentence were updated. The mark is recorded as a vector redraw of the team-supplied reference, not a NASA/agency asset. |
| Metadata | `index.html` `theme-color` updated to `#E7ECF1` to match the workspace canvas. |

The retained structure is B's hybrid personality — cinematic dark cosmos landing/space stage plus a calm light scientific workspace — now with navy/blue accents that match the logo reference rather than competing with it.

---

## 4. Adopted from Version A: Evidence read-aloud

Version A's TTS was the only feature where it was clearly better than B. It was reimplemented from scratch — no A code or markup was copied.

| Piece | Implementation |
| --- | --- |
| Pure helpers | `src/utils/readAloud.ts` — `isSpeechSupported()` checks for a non-null `window.speechSynthesis` and `SpeechSynthesisUtterance`; `speechLang()` maps `en → en-IN`, `hi → hi-IN`; `buildReadAloudText()` concatenates **only what is on screen** — question, localized classification label, conclusion statement and explanation paragraphs — never new claims or numbers. |
| Hook | `src/app/useReadAloud.ts` — wraps `speechSynthesis.speak/cancel`, sets `lang` and a slightly slower Hindi rate, tracks `speaking`, clears state on `onend`/`onerror`, cancels on unmount. |
| UI | `src/pages/Evidence.tsx` explanation card header: `Read aloud` / `Stop` button (`data-testid="read-aloud"`, `aria-pressed`, `Volume2`/`Square` icons, `title`). It cancels when the result, explanation level or language changes (so spoken words never describe a stale result). If speech is unsupported the button stays visible but disabled with an explanatory `aria-label` and tooltip. All labels are EN/HI via `useUi().t(...)`. |
| Tests | `src/tests/readAloud.test.ts` (4 tests: script composition, Hindi/blank handling, language tags, availability + fallback). `e2e/evidence.spec.ts` adds two tests: mocked Web Speech verifies utterance text/language, stop, language switch cancellation and unmount cancellation; unsupported browser verifies the disabled graceful fallback. |

**Discarded from Version A (and why):**

1. Single compiled 3.37 MB `index.html` with no source/tests/lockfile — unmaintainable and unverifiable; cannot be the base.
2. Fake-AI custom-question verdict — "weather on Mars tomorrow?" returned *Partially supported* with planet-radius evidence; violates scientific honesty. B's matcher refuses with "Not supported".
3. 420-planet subset of 6,438 matches with no documented selection rule and no uncertainties — B bundles all 6,488 planets with missing counts and uncertainties.
4. Monthly-only climate snapshot — prevents daily extremes and exact rainfall/day completeness checks; B has 12,784 contiguous daily records with zero missing days.
5. Automatic Open-Meteo forecast fetch on load + "Sync Live API" + NASA APOD API-key option — conflicts with offline-first, no-key, ₹0 constraints; B only calls optional keyless services on explicit action and keeps bundled data.
6. Two-second full-screen transition overlay — slows exploration; B uses immediate lazy routes with a loading fallback.
7. Hard-coded Solar System reference rows without bundled provenance — not retained; B's Earth reference constants are documented and tested.
8. Pink/teal visual accent language — replaced by the supplied navy/blue brand direction.

**Already in B (no duplicate work):** R² is computed by the engine, asserted in unit tests, shown in Advanced explanations and documented in Sources and Scientific Methods.

---

## 5. Quality bar and verification

The consolidation was verified with the repository's full pipeline plus dedicated visual captures and an expanded screenshot script:

- `scripts/capture-screenshots.mjs` now accepts `[outDir=final] [routes=landing,climate]` and writes all 12 routes at **desktop 1440×900, laptop 1366×768 and mobile 390×844**, plus full-page captures of the five showcase routes (landing, dashboard, climate, space, evidence) at desktop and mobile. Final captures live in `docs/screenshots/final/`.
- New `docs/QUALITY_REPORT.md` records the actual commands, outputs, build sizes, test counts, export/offline/API-failure checks, visual QA notes and limitations of this final pass.
- All earlier docs were refreshed for the definitive build: `README.md`, `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/PRODUCT_SPEC.md`, `docs/DATA_SOURCES.md`, `docs/SCIENTIFIC_METHODS.md`, `docs/TEST_REPORT.md`, `docs/DEMO_SCRIPT.md`, `docs/SUBMISSION_CHECKLIST.md`, `docs/AI_DEVELOPMENT_LOG.md` and `docs/ASSET_CREDITS.md`.

Final results (from [QUALITY_REPORT.md](QUALITY_REPORT.md)): data validation passes; typecheck and lint pass; **127 unit tests pass in 8 files**; production build passes; Playwright passes **75 tests with 5 intentional skips** across desktop-chromium and mobile-chromium; offline/export/API-failure checks pass. No scientific logic, threshold, formula or dataset snapshot was modified in this consolidation.

---

## 6. Change inventory

| Area | Files |
| --- | --- |
| Brand | `src/components/layout.tsx`, `src/styles/index.css`, `index.html`, `public/icons/favicon.svg`, `public/assets/brand/astrion-mark.svg` (new), `public/assets/ATTRIBUTION.json`, `public/assets/README.md`, `docs/ASSET_CREDITS.md`, `src/pages/About.tsx` |
| Palette alignment | `src/components/charts.tsx`, `src/components/weather.tsx`, `src/components/EarthVisual.tsx`, `src/pages/Landing.tsx`, `src/pages/Evidence.tsx`, `src/pages/Compare.tsx`, `src/pages/Space.tsx`, `src/pages/Learn.tsx`, `src/pages/Missions.tsx` |
| Read-aloud | `src/utils/readAloud.ts` (new), `src/app/useReadAloud.ts` (new), `src/pages/Evidence.tsx`, `src/tests/readAloud.test.ts` (new), `e2e/evidence.spec.ts` |
| QA tooling | `scripts/capture-screenshots.mjs`, `docs/screenshots/final/**` (new captures) |
| Reports & docs | `docs/AUDIT_REPORT.md` (new), `docs/FEATURE_MATRIX.md` (new), `docs/CONSOLIDATION_REPORT.md` (new), `docs/QUALITY_REPORT.md` (new), plus refreshed docs listed in §5 |

## 7. Rollback

If anything must be compared with the pre-consolidation state:

```bash
git diff checkpoint-pre-merger..integration/definitive-astrion
git checkout checkpoint-pre-merger   # detached preview only; main is untouched
```

No data snapshots or original archives were altered, so a rollback loses only the UI/brand/read-aloud consolidation and documentation additions.
