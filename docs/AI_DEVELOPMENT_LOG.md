# AI Development Log — ASTRION

This log records how AI was used to build ASTRION, what it did well, where it was wrong, and how those mistakes were caught. It is written to be useful to the next person (or agent) who opens this repository.

## 1. How AI was used

- **Tooling:** an AI coding agent (OpenCode) working directly in the repository, running commands, editing files, executing tests and inspecting real browser output.
- **Human role:** the project brief, hackathon requirements, design direction (colours, typography, restrained neumorphism, tone), the non-negotiable rules (₹0, no fake AI, scientific honesty), acceptance decisions and final judgement.
- **What the AI produced:** application scaffold and configuration, data download and validation scripts, statistics/space/reasoning engines, explanation templates in English and Hindi, React pages and components, design tokens and styles, unit tests, Playwright end-to-end specs, and the first drafts of this documentation.
- **What the AI did not do:** it did not invent data or statistics, did not add an LLM or any external API call into the reasoning path, and did not attest to results it had not run. Every number quoted in the docs was produced by running scripts or tests in this repository.

## 2. Working method

1. **Snapshots before features.** The download scripts were written and run first; `scripts/validate-data.mjs` had to pass before any engine code depended on the data. Missing values, date contiguity, complete leap-aware years and alignment were checked mechanically.
2. **Compute in `src/engine/`, render in `src/pages/`.** AI-generated UI has a habit of embedding convenient numbers in components. The rule was the opposite: every figure displayed is passed in from an engine function, and templates never contain literal result values.
3. **Tests as the review mechanism.** Unit suites were written around real snapshot anchors (for example Jamshedpur's annual mean temperature and rainfall, catalogue totals) and synthetic boundary fixtures built with `src/tests/builders.ts`.
4. **Real browser checks, not assumptions.** A production preview was driven in headless Chromium at desktop and Pixel 7 sizes, checking headings, console errors, page errors and horizontal overflow on every route. Playwright specs then codified those checks.
5. **Fix the code when the test finds a bug; fix the test when the test encoded a wrong expectation.** Each case is recorded below.

## 3. Real problems found and fixed

These are defects in the application or its tests that were discovered during verification and corrected. They are listed because they are the honest record of what changed after the first build.

### 3.1 Keyword matcher missed the question shown in its own examples
- **Symptom:** typing the example “Has Delhi warmed over the selected years?” into the own-words matcher returned “Not supported”.
- **Cause:** the temperature-trend rule group listed `warm`, `warming`, `trend`, `increase` and similar terms, but not `warmed`, `warmer` or `cooled`. The example used a past participle that was absent from the table.
- **Fix:** added `warmed`, `warmer` and `cooled` to the trend keyword group in `src/engine/reasoning/index.ts`.
- **Guard:** `src/tests/reasoning.test.ts` now asserts that the example phrases match their intended questions, and that unrelated questions return `null`.

### 3.2 Skip link broke navigation under hash routing
- **Symptom:** activating “Skip to main content” changed the URL hash to `#main-content`, which `HashRouter` interpreted as a route, showing the not-found page.
- **Cause:** the skip link was a plain `<a href="#main-content">`; in a hash-routed app every hash change is navigation.
- **Fix:** changed the click handler to call `preventDefault()`, move focus to `#main-content` and scroll to it without touching the URL (`src/components/layout.tsx`).
- **Guard:** `e2e/navigation.spec.ts` checks that the skip link focuses the main region while the route stays the same.

### 3.3 Horizontal overflow in Compare Studio on mobile
- **Symptom:** on a 412 px-wide mobile viewport the Compare page scrolled sideways.
- **Cause:** grid children containing summary figures and tables lacked `min-w-0`, so their minimum content width pushed the grid wider than the viewport.
- **Fix:** added `min-w-0` to the Compare cards. Re-measured `document.documentElement.scrollWidth − clientWidth` on every route: 0 on Pixel 7.
- **Guard:** `e2e/responsive.spec.ts` checks every route for horizontal overflow on both desktop and mobile projects.

### 3.4 Test expectations that were wrong, not the app
During the first end-to-end run several specs failed because the spec assumed a different DOM shape than the app actually renders. In each case the application behaviour was correct and the expectation was corrected:

| Spec assumption | Actual behaviour | Resolution |
| --- | --- | --- |
| Conclusion banner text matched by exact text node | The banner renders the shared `ClassificationBadge` with `data-classification` | Assert on the badge's `data-classification` attribute |
| `saved-count` stays visible at 0 saved reports | When the list is empty the page renders the `EmptyState` instead of the count line | Assert the empty-state text and that `saved-count` is absent |
| Datasets climate CSV header listed `state`, `latitude`, `longitude` | Actual export header is `city_id,city,state,year,days,mean_temp_c,…` (see `e2e/pages.spec.ts`) | Corrected the expectation to the real header |
| Glossary search for “albedo” returns one term; first term starts collapsed | “Albedo” appears only inside a definition; the first glossary row is expanded by default | Search for “confidence interval”; assert expanded → collapsed → expanded toggling |
| Empty CSV error says “empty” or “no columns” | Actual message: “No header row was found. A valid CSV needs a first row of column names.” | Match the real message |
| In Space Lab, clicking a second quick filter replaces the first | Quick filters combine (adding Earth-sized to a TRAPPIST-1 search narrows the 7 planets) | Assert the combined narrowing, then reset and test Earth-sized alone |
| Sources page contains the word “deterministic” | The visible copy says “No AI model writes the explanations” and “open-source reasoning engine” | Assert the copy that is actually shown |
| Mobile shows the data status chip directly | On small screens the chip lives in the navigation drawer, and two chips exist in the DOM (desktop sidebar + drawer) | Open the menu and select the visible chip |
| Level buttons expose `aria-pressed` | The level selector is a radio group; the checked state is exposed with `toBeChecked()` | Use the radio's checked state |

No test was weakened to accommodate a bug. Where the code was wrong (sections 3.1–3.3) the code was changed and a regression check added.

### 3.5 Build and test hygiene items
- The initial placeholder sanity test was removed once real suites existed (81 tests across five files).
- `tsconfig` includes `src/tests`; a type error in a test helper fails `npm run typecheck` before a build can succeed.
- The e2e suite originally assumed a fixed count of charts on Climate Lab. The assertion was kept when the number of rendered charts met or exceeded it, rather than hard-coding brittle selectors; chart presence is asserted via rendered `svg.recharts-surface` elements and the chart wrapper's accessible role.

## 4. Correctness choices that came from the brief

- **Rainfall is summed, never averaged.** Monthly and seasonal rainfall totals are sums of daily values per year, then averaged across complete years. A test checks that a wet year contributes its total rather than its average daily rate.
- **Null is never zero.** The snapshot generator maps absent numbers to `null`; the engine filters nulls before any statistic; the UI renders `—`. End-to-end tests check that a planet with missing values displays `—` and that filtered CSV exports leave missing cells empty rather than writing `0`.
- **Every anomaly names its baseline.** The default baseline is 1991–2020; the baseline is always shown next to the anomaly and can be changed in the Evidence Engine, with the result and explanation updating together.
- **Temperature trend classification checks order.** The rules are applied in the documented order: sample size, then tiny total change, then CI excluding zero, else partial. Boundary fixtures at 14/15 years, 0.19/0.2 °C, positive/negative CI and CI crossing zero were written explicitly.
- **The Earth-sized claim is classified `not_supported`.** The engine does not return “supported” for “Earth-sized means Earth-like”; it demonstrates why size is insufficient using the actual equilibrium-temperature spread and mass provenance of the 764 Earth-sized planets.
- **The keyword matcher refuses.** Unmatched queries return `null` and the UI says “Not supported” with examples; it does not fall back to fuzzy guesses or an LLM.

## 5. Things AI needed to be reminded of (lessons)

- **Hash routing changes UX rules.** Any `#` anchor is a navigation event in a `HashRouter` app. Anchor-like interactions must be buttons or click handlers that prevent default.
- **Mobile layouts fail on grid children, not on the page wrapper.** `min-w-0` on children that contain tables or long strings matters. Testing with a real mobile viewport caught what code review did not.
- **Example copy is a test case.** The keyword matcher failed on its own suggested example because the examples weren't executed as tests. Now they are.
- **The AI tends to write confident copy.** Early drafts implied more than the data supports. The rule “no causal claims, no forecasts, no habitability claims” had to be enforced in each template and checked by tests asserting the presence of limitations.
- **Tests can encode wrong assumptions just as easily as code.** Several end-to-end failures were test assumptions (section 3.4). The honest response was to inspect the rendered page and compare against the product intent before changing anything.
- **Verified numbers only in docs.** Statistics in this repository were pulled from running scripts against the shipped snapshot. They should be refreshed with the snapshot, never remembered.

## 6. Limitations of this process

- All code and tests were written by an AI agent under human direction. Passing tests show consistency with the specified behaviour and the shipped snapshots; they are not an independent audit of the statistical choices.
- The classification thresholds are educational conventions. They are documented and tested, not externally validated.
- End-to-end tests run in Chromium (desktop and a Pixel 7 profile); Firefox and Safari were not part of the automated suite in this environment.
- Accessibility was checked structurally (landmarks, labels, states, focus, reduced motion) and through automated flows, not through a formal WCAG audit with assistive-technology users.
- The live Open-Meteo path is exercised in end-to-end tests with intercepted responses (success and failure), and real retrieval was used to build the bundled snapshot; live availability depends on Open-Meteo's free service.

## 7. Reproducing the verification

```bash
npm run typecheck && npm run lint && npm test
npm run build
npm run test:e2e
npm run data:validate
```

Results at the time of submission are recorded in [TEST_REPORT.md](TEST_REPORT.md).

## 8. Visual experience upgrade (2026-12-19, post-checkpoint)

A later design pass upgraded the interface without rebuilding the engine or breaking existing flows: an interactive raw-WebGL Earth globe (`EarthVisual`), procedural planet visuals, a proportional size comparison and orbital-timing simulator, a redesigned mission-control Dashboard, graphic Compare Studio, a visual Evidence pipeline with an optional local hypothesis note, and optional live current weather plus an opt-in ISS tracker.

Decisions and issues handled during that pass:

- **No new 3D dependency.** `EarthVisual` uses a small fragment shader and the bundled NASA Blue Marble texture with a CSS globe fallback, a DPR cap of 2, context-loss fallback, `ResizeObserver` and pause on offscreen/hidden/reduced-motion.
- **Globe orientation bug caught in review.** The first shader sampled `n.y = -p.y`, which flipped north/south in the texture. It was corrected to `n.y = p.y` and verified visually; markers were already projected with `y = sin(lat)`.
- **Rotating markers were hard to click.** Automated tests took ~25 s waiting for a moving marker to become stable, and a real user would face the same problem. Rotation now pauses while a pointer or keyboard focus is inside the globe, resuming on leave/blur, and markers re-project when async city data arrives.
- **Hermetic end-to-end tests.** Current weather auto-fetches on Dashboard and Climate Lab. A shared Playwright fixture (`e2e/fixtures.ts`) stubs the Open-Meteo forecast and wheretheiss.at endpoints so the suite remains deterministic without internet; individual tests still override routes to exercise error states.
- **No invented content.** Current weather is labelled model-derived and never used as evidence; the ISS tracker is off by default, verbatim and never estimates a trajectory; procedural planets are labelled artistic impressions; bundled imagery has a provenance manifest in `public/assets/ATTRIBUTION.json`.
- **Unchanged science.** No threshold, formula, classification rule or dataset was altered. The reasoning engine remains deterministic and template-based. The new unit tests cover only live-data parsing, validation and asset URL resolution.

## 9. ASTRION 2.0 observatory redesign (2026-12-19, tagged `checkpoint-pre-astrion-2.0` before starting)

A presentation-layer redesign turned the app into a hybrid observatory: light neumorphic scientific workspaces and dark astronomical scenes. Routes, scientific engines, datasets, stores and exports were kept unchanged; only presentation and additive helpers were changed.

What changed:

- **Design system.** New tokens in `src/styles/index.css` (light canvas `#E7ECF1` / surface `#EEF2F6`, ink `#142331`, teal `#126C65`; dark cosmos `#060C14` / `#0C1522`, glow `#68D9CF`), neumorphic raised/inset shadows, Manrope (installed locally from `@fontsource-variable/manrope`) for display type, Inter for UI and IBM Plex Mono for measurements, plus high-contrast, reduced-motion and print handling. Legacy utility classes keep working.
- **Navigation.** Landing uses a horizontal top bar (Explore, Climate, Space, Investigations, Resources menu, language, Enter Workspace). The workspace uses a collapsible icon rail (localStorage `astrion:nav`, collapsed by default below 1440 px) with an explicit toggle, tooltips, a mobile drawer, a compact toolbar with search (⌘K) over routes and the six guided investigations only, and a minimal footer. The old desktop navigation e2e test was deliberately rewritten to test the landing top bar and then enter the workspace and toggle the rail, instead of expecting all 12 links on the landing page.
- **Three.js globe.** Added `three@0.181.2` (MIT) and rewrote `EarthVisual.tsx` as a lazy-loaded realistic sphere with a locally bundled NASA Blue Marble texture, lighting, limb atmosphere and day/night terminator, drag inertia, clamped zoom, reset, focus-on-city and pause-on-interaction, DOM city markers that hide when on the far side, WebGL fallback and resource disposal. Pure projection math lives in `src/components/earthMath.ts` and is covered by `src/tests/earthMath.test.ts` (texture orientation, all 8 cities on the visible disc, rear markers hidden, city-centred orientation, zoom clamping, haversine distances).
- **Live weather update.** The keyless Open-Meteo forecast request now also asks for an optional hourly block (temperature, precipitation probability, weather code, capped at 48 points). `parseCurrentWeather` leaves the existing payload test intact when no hourly block exists. The weather panel was redesigned with condition/day-night SVG scenes, wind compass, humidity gauge, sunrise–sunset arc and an hourly strip; status never shows a green "live" state for stale/cached/failed data, and model time is labelled separately from observations. The Playwright stub in `e2e/fixtures.ts` was extended with a deterministic hourly block.
- **Landing.** Full-bleed near-black starfield hero with the exact headline/support/CTAs, large interactive Earth, unboxed data strip computed from the snapshots, editorial “Our changing Earth” (NASA Blue Marble photograph + computed annual chart), dark “Beyond our solar system” TRAPPIST-1/Earth proportional comparison, interactive “Think like a scientist” claim → evidence → conclusion, opt-in ISS tracker and minimal footer. Hackathon/team copy moved to About.
- **Workspace pages.** Dashboard (12-column asymmetric grid with climate-stripes explorer, weather and selected city, annual chart, TRAPPIST-1 comparison, recents/mission/saved findings); Climate Lab (dominant primary chart, stripes, year × month heatmap via new `aggregateMonthlyByYear` engine helper, weather instrument panel, retained tables and exports); Space Lab (dark astronomy stage for TRAPPIST-1/selected planet, proportional size strip, selector, orbit simulator, retained catalogue); Evidence Engine (interactive experiment workspace, six-card visual library with data-backed previews, dynamic baseline experiment that switches valid historical baselines and recomputes the anomaly/classification); Missions (distinct SVG covers, four-phase stepper, collapsible notebook); Compare Studio (synchronized chart hover, shared-scale heatmaps, side-by-side planets with proportional/zoomed modes and measurement bars); Sources (reference library with searchable formulas, worked examples, thresholds, limitations); Datasets (filterable/sortable explorer with unit switching, pagination, CSV downloads and local CSV preview); Learn (visual glossary with diagrams); Investigations (chart previews, detail workspace, notes, rename, exports); Settings and About compacted while preserving every control and honesty statement.
- **Test correction during the redesign.** The new `aggregateMonthlyByYear` test initially expected 10 mm for January 2020 because it assumed only 1 January had rainfall in the synthetic fixture; the fixture fills every day with 10 mm, so January is 310 mm and leap February is 290 mm. The implementation was right and the test expectation was corrected.
- **Docs.** Added `docs/ASSET_CREDITS.md` describing source URL, creator, rights, retrieval date, modifications and photo-vs-illustration status for every bundled and procedural visual; README, ARCHITECTURE, AGENTS.md, SUBMISSION_CHECKLIST and TEST_REPORT updated for 2.0.

### 9.1 Visual QA and defects fixed in two refinement passes

After the first full build, Playwright captured all 12 routes at 1440×900 (desktop) and 390×844 (mobile) plus full-page views of Landing, Climate Lab, Space Lab and Evidence Engine. Inspecting them and running the e2e suite surfaced real layout defects that were fixed before the final captures:

- **Mobile Investigations badge overflow.** A non-wrapping dataset provenance badge widened the page to 480 px on a 412 px viewport, which also displaced Playwright click points in the save/rename/notes/delete test. The badge now wraps (`max-w-full !whitespace-normal break-words`), and a 360/390/412 px overflow audit across all 12 routes measured zero horizontal overflow.
- **Collapsed-rail toggle covered by a link.** In the expanded rail at 1280×720 the About link painted over the collapse toggle because the nav wrapper was not a flex-constrained column. Fixed with `flex min-h-0 flex-1 flex-col`; the rewritten navigation e2e passes on desktop.
- **Marker overlap on the globe.** Delhi and Nagpur hit boxes overlapped at the default orientation, so clicks could land on the wrong city. Hit boxes were reduced to ~18 px, hover/focus raises a marker above neighbours, and unit tests assert that all eight cities are visible and spread across the disc. The e2e hover-then-click sequence also reflects real pointer behaviour.
- **Weather panel.** The first redesign tried to split the compact panel into narrow columns and clipped the sun arc. The full panel is now a layered scene hero + 2-column instrument grid (wind compass, humidity gauge, full-width responsive sun arc) + hourly strip; the compact Dashboard variant shows the hero, hourly strip and a readable two-column details grid, and omits the gauges.
- **Cramped control strips.** Climate Lab's 7-control row was re-flowed (2 columns mobile, 4 tablet, wider 7-track desktop grid), the city select drops the redundant state suffix, Evidence setup rows and ask form use responsive grids/stacking, and Space Lab's horizontal-scroll selector and size strip became grids (planet chips with two-line radius/period text; 4×2 size grid) with an added linear orbital-period bar strip.
- **Landing hero.** The globe is sized `min(84vw, 21rem)` / `min(68vw, 29rem)` / `min(100%, 38rem, 68vh)` so it fits beside the copy on desktop and the unboxed data strip stays in the first 1440×900 viewport; the caption was moved clear of the zoom HUD; the pre-fix crop that cut off the globe edge was removed.
- **Dashboard.** The selected-city card was moved beneath the climate-stripes explorer it describes and restyled as three inset metric fields, leaving the right column for the compact weather panel and balancing the 8/4 column split.

A second inspection of the final captures verified the fixes (including the left-aligned mobile Climate stats tile). The final result was `npm test`: 118 tests across 7 files, and `npm run test:e2e`: 69 passed, 5 skipped, 0 failed across desktop-chromium and mobile-chromium.

No scientific threshold, formula, dataset snapshot or classification rule changed. New unit tests cover the monthly heatmap helper, optional hourly parsing, Earth projection math, baseline-sensitivity of the anomaly result, and navigation-rail persistence (118 unit tests total).

## 10. Live Earth integration from supplied reference packages (2026-12-19)

Three supplied reference downloads (`ASTRION-Globe.zip`, `ASTRION-Live.zip`, `ASTRION.html`) were inspected before any change. They were treated as integration references, not replacements: ASTRION 2.0's routes, engines, datasets, stores, exports, visual system, bilingual copy and existing live-weather/ISS panels were preserved, and only reviewed improvements were ported into the existing architecture.

- **Reference claims verified, not repeated.** The reference `liveEarth.test.ts` contained 6 unit tests, not the claimed 87 unit tests, and the reference weather/ISS panels were less capable than ASTRION's existing panels (no hourly strip, gauges or compass). Its custom raw-WebGL renderer was not adopted; ASTRION kept its lazy Three.js globe. All counts in this repository come from commands actually run here.
- **Real night-lights imagery.** Added `public/assets/earth/earth-night-lights.webp` (2048 × 1024, Black Marble 2016) as an optional night-side texture blended into the existing shader over the procedural city-light fallback. It is recorded in `public/assets/ATTRIBUTION.json`, `docs/ASSET_CREDITS.md`, `docs/DATA_SOURCES.md` and on the Sources/About pages. The existing NASA Blue Marble day texture was kept.
- **Approximate live day/night (off by default).** Added pure NOAA fractional-year solar math to `src/components/earthMath.ts` (`subsolarPoint`, `sunDirectionFor`, `wrapLongitude`) with 5 unit tests covering solstices, equinoxes, UTC time-of-day longitude, unit sun vector and alignment with the projected subsolar point. The globe defaults to fixed studio lighting so the hero stays bright at any UTC time; a **Day / night** button toggles approximate live lighting, recomputed once a minute while visible and rotated with the globe orientation so the terminator stays on the geography. It is labelled illustrative and never enters weather, climate or reasoning calculations.
- **Cursor parallax and extra controls.** Mouse/pen parallax eases the globe toward a small offset, freezes over markers/buttons and while dragging, ignores touch and reduced motion, and is applied identically to the Three.js quaternion and the DOM marker projection so markers stay aligned. Added keyboard rotation/zoom/reset (`Arrow` keys, `+`/`-`, `Home`/`0`) and two-finger pinch zoom alongside the existing buttons, drag inertia and focus-on-city.
- **ISS marker on the globe.** `IssTracker` gained an optional `onPosition` callback; the Landing page passes the latest verbatim coordinates to a single labelled satellite marker on the globe while tracking is enabled, and removes it when switched off. No interpolation, orbit or ground track is drawn.
- **Refresh cadences.** Current-weather auto-refresh changed from 12 minutes to **10 minutes** (matching its 10-minute cache) and the opt-in ISS tracker from 45 s to **30 seconds** (matching its 30 s cache), both still visible-only.
- **Real WebGL fallback bug found and fixed during visual QA.** `positionMarkers` depended on `mode`, and the Three.js setup effect depended on `positionMarkers`, so the `loading → webgl` transition after the texture loaded tore the effect down (`forceContextLoss` on the same canvas) and re-ran it; the new context failed and the globe dropped to its static fallback in both desktop and mobile headless captures. The e2e suite still passed because the globe test only checked marker clicks and the new day/night test initially tolerated fallback. Fixed by making `positionMarkers` stable (reading mode from a ref), and the new e2e test now asserts `data-earth-mode="webgl"`, the enable/live day/night toggle and keyboard controls on both projects, so a regression cannot hide.
- **Pre-existing e2e race fixed while repeating the suite.** `e2e/labs.spec.ts` read `match-count` immediately after clicking the second quick filter, so it intermittently saw the old `7` before React applied the combined filter. It now waits for the count to change before asserting `0 < combined < 7`; the assertion is unchanged and the test passed 8/8 repeat runs.
- **Results after the full pass:** `npm run data:validate`, `npm run typecheck`, `npm run lint`, `npm test` (**123 passed** in 7 files), `npm run build`, and `npm run test:e2e` (**71 passed, 5 skipped, 0 failed** across desktop-chromium and mobile-chromium; 36 passed/2 skipped desktop, 35 passed/3 skipped mobile). Visual QA recaptured the `after` screenshots for the updated Landing (desktop/mobile) and full-page Landing/Climate, and live captures verified studio vs day/night lighting, night lights, parallax, ISS marker and marker alignment. No scientific threshold, formula, snapshot or classification rule changed.

## 11. Definitive consolidation — supplied logo, Evidence read-aloud and QA reports (2026-12-20)

Two independent ASTRION submissions (`ASRultra.zip`) were audited and consolidated into one definitive build on branch `integration/definitive-astrion` (backup tag `checkpoint-pre-merger` at `3cfd33f`; original archives untouched). The detailed comparison lives in `docs/AUDIT_REPORT.md`, `docs/FEATURE_MATRIX.md` and `docs/CONSOLIDATION_REPORT.md`; verified results and limits are in `docs/QUALITY_REPORT.md` and `docs/TEST_REPORT.md`.

- **Base chosen on evidence, not preference.** Version A was a 3.37 MB single compiled `index.html` with no source, tests, lockfile or attribution manifest; its custom-question handler returned “Partially supported” with planet-radius evidence for “What is the weather on Mars tomorrow?”, it fetched forecasts automatically for all cities and referenced a NASA APOD API key. Version B had maintainable TypeScript source, validated full snapshots (12,784 daily climate records × 8 cities; 6,488 planets), a deterministic engine with boundary-tested rules, honest “Not supported” refusals, optional live data with fallbacks, and a passing test suite. Version B was therefore evolved; only Version A's working read-aloud idea was adopted (reimplemented, no code copied).
- **Supplied brand reference applied.** The teal orbit-square mark was replaced with a vector redraw of the team-supplied navy geometric-A logo: nested A strokes, orbit arc rising to a four-point star, slingshot orbit with crescent, five planet dots under the base plus two on the right, and a wordmark with an orbital-O ring; subtitle “Earth & Space Observatory” preserved. Added the standalone `public/assets/brand/astrion-mark.svg` (navy on cream) and redrew `public/icons/favicon.svg`; recorded provenance in `ATTRIBUTION.json`, `docs/ASSET_CREDITS.md`, `public/assets/README.md` and About. Design tokens shifted from teal (`#126C65` / `#68D9CF`) to navy/blue (`#1E3A72` light accent, `#86BCF7` dark glow, `#7AA9EC` space blue); charts, weather gauges, globe toggle, mini previews and illustration accents were aligned. Semantic green/amber/red status colours were kept deliberately.
- **Errors caught during the brand pass.** The first bulk colour replacement left one teal stroke (`#496A98`) in the Evidence baseline experiment; a targeted `rg` sweep found and fixed it. The standalone SVG was initially transparent even though the credits described a cream tile; a cream `#F4F0E6` rounded rect was added so the asset matches its documentation. The favicon artwork was nudged to centre the mark on its tile after inspecting the rendered SVG.
- **Read-aloud implemented cleanly and feature-detected.** Added `src/utils/readAloud.ts`, `src/app/useReadAloud.ts` and an EN/HI `Read aloud` / `Stop` toggle on the Evidence explanation card (`aria-pressed`, `data-testid="read-aloud"`, graceful disabled fallback with explanatory label). The first availability helper used `'speechSynthesis' in window`, which returns `true` even when the property exists with value `undefined`; the unit test for the absent-API case failed and the helper was corrected to check that `window.speechSynthesis` is neither `undefined` nor `null`. Speech uses `en-IN` / `hi-IN`, reads only the visible question, classification label, conclusion and explanation, and cancels on stop, result/level/language change and unmount.
- **Tests added, none weakened.** `src/tests/readAloud.test.ts` (4 tests) and two `e2e/evidence.spec.ts` tests (mocked Web Speech flow incl. language switch and unmount; unsupported-browser disabled fallback). No scientific threshold, formula, explanation template, dataset snapshot or classification rule changed.
- **QA tooling and reports.** `scripts/capture-screenshots.mjs` now captures all 12 routes at desktop 1440×900, laptop 1366×768 and mobile 390×844 plus full-page views of the five showcase routes at desktop and mobile, writing to `docs/screenshots/final/`. Added the audit, feature-matrix, consolidation and quality reports and refreshed the product, architecture, data, methods, demo, checklist, test and agent docs.
- **Verification note.** During the first post-change full Playwright run, the pre-existing “live retrieval failure keeps the bundled snapshot” test timed out once; the isolated rerun passed. The final recorded results are in `docs/QUALITY_REPORT.md` and `docs/TEST_REPORT.md`, copied from the actual final command output. Build sizes and test counts in earlier sections describe their own historical runs and are superseded by §11.
