# Demo Script — ASTRION

**Length:** ~5 minutes live (or ~3 minutes as a quick run). **Setup:** `npm run build && npm run preview`, open `http://127.0.0.1:4173/`. Everything below also works from the deployed GitHub Pages URL. No internet is required except for the optional live-data step (step 9).

> Tip: keep a second tab open at `/#/sources` to jump to when a judge asks “how do you know?”.

---

## 0:00 — Landing (15 s)

Open `/`.

- Read the headline: **“One Earth. Thousands of worlds.”** and the support line. Point out the supplied navy geometric-A brand mark and orbital-O wordmark in the top-left, the dark starfield hero and the large interactive Earth on the right: move the cursor to see the gentle parallax, drag to spin (it coasts with inertia), use the zoom controls or pinch, and try the arrow keys and **Day / night** toggle for an approximate live terminator over the bundled NASA Black Marble night lights. Hover or click a city marker to show it opens that city; markers hide when they rotate to the far side. Mention it is the bundled NASA Blue Marble and Earth at Night textures rendered with Three.js and labelled illustrative.
- Point out the horizontal top bar (*Explore, Climate, Space, Investigations, Resources*), the language switch and **Enter Workspace**.
- Point out the unboxed data strip computed from the snapshots (8 Indian cities, 35 years / 12,784 days per city, 6,488 confirmed exoplanets).
- Scroll briefly through **“Our changing Earth”** (Blue Marble photograph + computed annual chart) and **“Beyond our solar system”** (TRAPPIST-1 vs Earth proportional sizes), then the interactive **“Think like a scientist”** claim → evidence → conclusion. Mention the opt-in ISS tracker is off by default and reads an independent community API, not NASA; if enabled, its verbatim coordinates also appear as one labelled marker on the globe.
- Do **not** click around yet; move to the main event or click **“Take a guided tour”** to open the Evidence Engine.

## 0:15 — Guided Evidence Engine: the signature feature (2 min)

Click **“Take a guided tour”**. It opens the Evidence Engine on the temperature-trend investigation (`/#/evidence?q=climate-temperature-trend`). The workspace uses a collapsible icon rail on the left (collapsed by default on laptop widths — expand it with the toggle, or use the toolbar search / ⌘K palette for routes and the six guided investigations).

1. **The result.** Point out the visual pipeline (Question → Data → Analysis → Evidence → Conclusion) and the layout top to bottom:
   - the **question** (“Has Jamshedpur warmed over the selected years?”) and dataset/provenance chips;
   - the **conclusion banner** with the badge **Supported by the selected evidence**;
   - the computed findings: slope **+0.31 °C per decade** (95% CI **+0.19 to +0.42**), total fitted change **+1.04 °C**, warmest 2016 (27.3 °C), coolest 1992 (25.6 °C);
   - the **chart** (annual values, 5-year moving average, OLS line);
   - the **evidence table** (expand/collapse, CSV export) and the **“How this was computed”** details panel.
2. **Missing information and limitations.** Scroll to those two blocks. Say: “Every result has to show what is missing and what it does not claim — here, no cause is attributed to the warming and eight cities are not the globe.”
3. **Sources.** Point at the citations (Open-Meteo ERA5, retrieval time, baseline).
4. **Change a setting.** In *Investigation setup*, change **City** to **Delhi**. The result updates immediately and the wording, numbers and evidence all change with it.
5. **Change the explanation level.** Use the **Explanation level** control: choose **Beginner**, then **Advanced**. The explanation is rewritten for the level; the classification and evidence do not move. Mention that Hindi is available from Settings or the language switcher and that the explanation is a template filled with computed values — no model.
5b. **Read aloud (optional).** Press **Read aloud** on the Explanation card: the browser speaks the question, classification, conclusion and explanation (play/stop toggle, `en-IN`/`hi-IN`; it cancels when the result or language changes). Note it uses the browser's built-in Web Speech API, is disabled with an explanation where speech synthesis is unavailable, and only reads what is already on screen.
6. **Try the own-words matcher.** In *“Ask a question in your own words”* type `Who will win the cricket match tomorrow?` and click **Match to a guided question**. It answers **Not supported** and explains it only answers the six guided questions. Then type `Which city gets more rainfall?` and click again: it shows **Keyword match** and switches to the rainfall comparison.

## 2:15 — Six guided questions, one line each (30 s)

Click through the guided question buttons to show the variety (or just summarise):

- **Rainfall: Ranchi vs Jamshedpur** → **Supported**: Ranchi 1,338.1 mm/year vs Jamshedpur 1,233.6 mm/year, +8.5%, Ranchi wetter in 27 of 35 shared years.
- **Baseline anomaly** → **Supported**: recent 2014–2025 is +0.46 °C above the stated 1991–2020 baseline (26.2 °C), with 11 of 12 recent years above it. Change the baseline to show the result recomputes.
- **Earth-sized ≠ Earth-like** → **Not supported** for “Earth-sized means Earth-like”: 764 Earth-sized planets, 723 with an equilibrium temperature ranging 148–6,911 K (median 910 K); only 34 fall in 200–350 K; 590 of 764 masses are estimated from mass–radius relationships. This is the honesty showcase (R² is shown in Advanced explanations and on Sources).
- **TRAPPIST-1** → **Supported**: seven planets, periods 1.51–18.77 days, equilibrium temperatures 171.7–397.6 K — described as differences, no habitability claim.
- **Shorter period** → **Supported**: 3 of 5 selected planets orbit faster than Earth's 365.256 days. Add or remove a planet to show missing periods produce **partially supported**.

## 2:45 — Save, annotate, reopen, export (45 s)

1. On any result, click **Save investigation**. A confirmation appears with a link to **My Investigations**.
2. Open the link. Show the saved report list and detail view.
3. Click **Rename**, type a new title and save. Add a note and save it.
4. Click **Export JSON** (single report) or **Export all** to show the download.
5. Click **Reopen investigation** — it returns to the Evidence Engine with the exact same question and settings.
6. Mention **Print** uses the print stylesheet (navigation and buttons disappear).

## 3:30 — Labs and Compare (45 s)

- **Dashboard** (`/dashboard`): point out the asymmetric card grid — the featured climate-stripes explorer with city chips and the selected-city summary, the compact **Current weather** panel labelled as forecast model data (never climate evidence), and the annual chart, TRAPPIST-1 comparison and workspace activity cards below. Click another city chip to watch the stripes, weather panel and chart update together.
- **Climate Lab** (`/climate`): show the control bar (city, years, baseline, variable, grid cell), the enlarged interactive globe city picker (same drag/zoom/day-night controls; selecting a marker changes the city) alongside the current-weather instrument panel (condition scene, hourly strip, wind compass, humidity gauge, sunrise–sunset arc — all clearly separate from the 35-year record), then the dominant annual chart, climate stripes and year × month heatmap (incomplete months hatched, never zero), the annual table (35 rows) and the origin chip **Bundled snapshot**. Click **Annual CSV** to download. Optionally mention **Retrieve live range** (needs internet; on failure it keeps the bundled snapshot and says so).
- **Space Lab** (`/space`): show the dark astronomy stage for TRAPPIST-1 (or a selected planet) with the selected world's measurements and Earth-ratio bars, the proportional size grid with an orbital-period bar strip, and the planet selector. Show `6,488` matches and `764` Earth-sized below. Click **TRAPPIST-1** quick filter → 7 planets; run/pause the orbital-timing simulator (real periods, labelled schematic and not current positions). Search `1RXS J160929.1-210524 b` to show **—** for missing values (never `0`). Click **Export filtered CSV**.
- **Compare Studio** (`/compare`): show the graphical city cards and charts; hover a year to see synchronized chart tooltips, and switch to the heatmaps view. Switch to **Exoplanets** to show the proportional sizes, radius/mass/period bars and the Earth reference row.

## 4:15 — Datasets, Settings, Sources (30 s)

- **Datasets** (`/datasets`): provenance cards, completeness counts, CSV downloads. Optionally select a small CSV with **Import CSV** to preview it locally (nothing is uploaded).
- **Settings** (`/settings`): switch language to **हिंदी** and back (or leave it in Hindi for a beat), toggle **Larger text**, **High contrast**, **Reduce motion**; show they persist after a reload. Mention each **Reset** asks for confirmation.
- **Sources** (`/sources`): the formulas, the classification thresholds table, and section 5 on bundled visual assets and optional live services. Say: “This is the answer to ‘how do you know?’ — the thresholds are written down and unit-tested on both sides, and imagery is credited with source and rights.”

## 4:45 — Close (15 s)

“ASTRION is a static site with no server, no login, no tracking, no API keys and no AI model at runtime. It ships two validated public datasets, computes everything in the browser, shows its evidence and limitations, and is free to host. Everything you saw was computed from the bundled data.”

---

## Short version (3 minutes)

Landing (supplied navy brand mark) → **Take a guided tour** → point at conclusion, findings, evidence, limitations → **Explanation level: Beginner/Advanced** → **Read aloud** play/stop → matcher refuses a cricket question and routes a rainfall question → **Earth-sized ≠ Earth-like** (Not supported) → **Save investigation** → rename/note/export → **Sources** thresholds table → close.

---

## Strongest jury features (what to emphasise)

1. **Honest deterministic Evidence Engine** — six guided questions with transparent thresholds, missing information, limitations, citations and four classifications; custom questions are refused with “Not supported”, never dressed up as an answer. The dynamic baseline experiment recomputes the real anomaly and classification.
2. **Scientific honesty showcase** — “Does Earth-sized mean Earth-like?” returns *Not supported* from the actual 764-planet equilibrium-temperature spread and mass provenance; nulls render as `—`; rainfall is summed, not averaged; no causal or forecast claims.
3. **Real, validated snapshots at scale** — 12,784 contiguous daily ERA5 days × 8 Indian cities (0 missing) and all 6,488 planets from NASA `PSCompPars` with uncertainties; `npm run data:validate` passes.
4. **Premium observatory identity aligned to the supplied logo** — dramatic dark cosmos landing with interactive Three.js Earth (NASA Blue Marble + Black Marble night lights, optional approximate day/night, ISS marker only when opted in) in a single navy/blue brand with the redrawn geometric-A mark and orbital-O wordmark.
5. **Complete research workspace** — Climate Lab, Space Lab, Compare Studio, five Missions, saved Investigations, Datasets with local CSV import, Sources & Methods, Learn, English/Hindi, settings, and optional keyless live weather/ISS with graceful failure states — all static, keyless and ₹0.
6. **Accessibility and follow-through** — Evidence read-aloud with graceful fallback, three explanation levels, reduced motion, high contrast, text size, skip link, ARIA states, keyboard/pinch globe controls, and a verified test suite plus real three-viewport screenshots.

---

## Likely judge questions and short answers

| Question | Answer |
| --- | --- |
| “Is this just an LLM wrapper?” | No. There is no model or API call in the reasoning path. The six questions are pure TypeScript functions, explanations are templates with computed values, and the keyword matcher is a rule table that refuses unknown questions. |
| “Where do the numbers come from?” | `public/data/climate-daily.json` (Open-Meteo ERA5, 12,784 days × 8 cities) and `public/data/exoplanets.json` (NASA Exoplanet Archive `PSCompPars`, 6,488 planets), regenerated by scripts with timestamps and exact URLs in the metadata. |
| “Could you have hard-coded the findings?” | Every result can be recomputed: change city/years/baseline/planets and the numbers, chart, evidence table and explanation all update. Evidence tables export to CSV and the engine is unit-tested against real snapshots. |
| “Why do you say Earth-sized isn't Earth-like?” | Radius alone doesn't determine surface conditions. The catalogue's 764 Earth-sized planets with equilibrium temperatures span 148–6,911 K, and 590 of 764 masses are estimated from a mass–radius relation rather than measured. |
| “What about AI ethics and accuracy?” | The AI development log records what AI built, real bugs it introduced and fixed (skip link, keyword gap, mobile overflow, wrong test assumptions), and its limits. No fabricated content and no hidden AI. |
| “How is this free?” | Static build on GitHub Pages. No server or paid service. Fonts and icons are open-source and bundled. |
| “Is the brand logo the supplied one?” | Yes — the navy geometric **A** with orbit arc, four-point star, planet dots and orbital-**O** wordmark is redrawn as SVG from the team-supplied reference and used for the inline mark, favicon and standalone asset; accents across charts and panels are aligned to it. |
| “What about read-aloud and accessibility?” | Evidence has an optional browser Web Speech read-aloud with play/stop, EN/HI language matching, cancellation on content/language change and a disabled fallback when the browser lacks speech synthesis. It reads only the on-screen result. |
| “Does it work offline?” | Yes — after the page loads from the host, both datasets and all imagery are bundled. Only three optional requests exist: the explicit live climate range button, current weather on Dashboard/Climate Lab, and the opt-in ISS tracker. When they fail, the bundled analysis keeps working and the UI says so. |
| “Is the current weather part of the evidence?” | No. It is Open-Meteo forecast-model output (not a sensor), shown only as context and never used by the reasoning engine or described as evidence of climate change. |
