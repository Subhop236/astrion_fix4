# Scientific Methods — ASTRION

This document describes every calculation and classification rule used in the app. The same content is shown to users at `/#/sources` and inside the “How this was computed” panel of each Evidence result. Engine code lives in `src/engine/` and is covered by `src/tests/*.test.ts`.

A guiding rule: **“Supported” means “supported by the selected evidence in this dataset”, never “proven”.** Thresholds below are transparent educational conventions, not laws of nature or official statistical standards.

> **Definitive-build note (2026-12-20):** no formula, threshold, classification rule, explanation template or dataset snapshot changed during the consolidation. Evidence **Read aloud** is presentation-only: it speaks the on-screen question, localized classification label, conclusion and explanation paragraphs verbatim and never feeds back into any calculation.

---

## 1. Climate conventions

### 1.1 Complete years and missing data
- A calendar year is **complete for temperature** when all 365 or 366 days have a `tmean` value, and **complete for precipitation** when all days have a `precip` value.
- Incomplete years are excluded from averages, trends and anomalies, and are counted and reported in missing-data notes.
- Missing values stay `null`; they are never treated as zero.

### 1.2 Mean temperature
Arithmetic mean of available daily `tmean` values in the period (annual, monthly or seasonal). Since only complete years enter aggregates, all days in the period are present.

```
mean = (x₁ + x₂ + … + xₙ) / n
```

### 1.3 Rainfall totals
Rainfall is always a **sum of daily precipitation totals**. Monthly and seasonal rainfall sum the days inside the month/season for each year, then average those yearly totals across complete years. Daily rainfall is never averaged to produce a total.

```
annual total(Y) = Σ daily precipitation in year Y
mean annual rainfall = (Σ annual totals) / number of complete years
```

- **Rainy day:** a day with precipitation ≥ **2.5 mm** (India Meteorological Department convention). `RAINY_DAY_MM = 2.5` in `src/engine/statistics/climate.ts`.
- Units: `tmean`, `tmax`, `tmin` in °C; precipitation in mm (daily totals) and mm/year (annual totals).

### 1.4 Seasons (IMD, within a calendar year)
Seasons are defined inside one calendar year so that every season belongs to the year it is labelled with:

| Season | Months |
| --- | --- |
| Winter | January–February |
| Pre-monsoon | March–May |
| Monsoon | June–September |
| Post-monsoon | October–December |

### 1.5 Anomalies and baselines
- The **baseline mean** is the mean of complete annual values inside the stated baseline period (default **1991–2020**).
- `anomaly = annual value − baseline mean`.
- For rainfall, `percent anomaly = (annual total − baseline mean) / baseline mean × 100`.
- Changing the baseline changes the anomaly; the baseline is always named next to the anomaly and its chart.

### 1.6 Linear trend (ordinary least squares)
Annual values are regressed on calendar year using complete years only.

```
b = Σ(xᵢ − x̄)(yᵢ − ȳ) / Σ(xᵢ − x̄)²        a = ȳ − b·x̄
slope per decade = b × 10
total fitted change = b × (last year − first year)
CI₉₅ = b ± t(0.975, n − 2) · SE(b)
```

- `SE(b)` is the standard OLS slope standard error; `R²` is reported alongside.
- `t(0.975, n − 2)` uses exact two-tailed 95% table values for degrees of freedom ≤ 30 and the approximation `1.959964 + 2.37227/df + 3.6/df²` above 30.
- The confidence interval is reported per decade (multiplied by 10).
- A trend describes the selected past period only. It is not a forecast and says nothing about cause.

### 1.7 5-year moving average
Trailing mean of the five most recent annual values, shown only when five consecutive complete years exist. It is a visual smoothing aid and not a forecast.

```
MA₅(Y) = (v(Y−4) + v(Y−3) + v(Y−2) + v(Y−1) + v(Y)) / 5
```

### 1.8 Extremes
Hottest day, coldest day and wettest day are computed from the daily records of the selected city and range (with the date shown).

---

## 2. Exoplanet conventions

- **Missing values:** `null` stays `null`. Counts, medians, ranges and histograms use only reported (non-null) values; missing counts are shown separately.
- **Equilibrium temperature** (`pl_eqt`) is a blackbody estimate, not a measured surface temperature. Earth's reference value is 255 K; Earth's actual mean surface temperature is warmer because of its atmosphere.
- **Earth-sized (ASTRION working definition):** radius in **[0.8, 1.4] R⊕** (`EARTH_SIZED_RANGE` in `src/engine/space/exoplanets.ts`). This is a size label only and is always labelled a working definition.
- **TRAPPIST-1:** all planets in the snapshot whose host star is `TRAPPIST-1`.
- **Shorter-period:** orbital period < **365.256 days** (Earth's sidereal period).
- **Mass provenance:** the archive's `pl_bmassprov` values are grouped into measured, minimum (`Msini`), estimated (`M-R relationship` or similar) and unknown for display.
- **Percentile:** linear-interpolation percentile over reported values.
- **Reference constants for comparison only** (not archive rows): Earth radius 1 R⊕, mass 1 M⊕, period 365.256 d, insolation 1 S⊕, equilibrium temperature 255 K, host-star effective temperature 5,772 K.

### 2.1 Exoplanet summary definitions
- **Discovery method counts** and **discovery year counts**: number of planets per category/year using non-null fields.
- **Radius and equilibrium-temperature histograms:** fixed bins; planets without the field are excluded and the count excluded is reported.
- **Earth-sized count:** planets with a non-null radius inside [0.8, 1.4] R⊕.

---

## 3. Guided investigations and classification rules

Six guided questions are implemented. Each runs a pure function and returns a classification, computed findings, evidence rows, chart data, missing-information notes, limitations and citations.

Classification labels:

| Label | Meaning |
| --- | --- |
| **Supported** | The selected evidence meets the rule below for a clear result. |
| **Partially supported** | Evidence points in a direction but falls short of the threshold for a clear result. |
| **Not supported** | The selected evidence contradicts the claim or shows no meaningful effect. |
| **Insufficient data** | Too few complete observations to apply the rule. |

### 3.1 `climate-temperature-trend` — Has this city warmed over the selected years?
**Inputs:** city, start year, end year. **Method:** OLS on complete annual mean temperatures.

Rules, checked in order:

1. Fewer than **15** complete years → `insufficient_data`.
2. `|total fitted change| < 0.2 °C` → `not_supported`.
3. 95% CI of the slope excludes 0 (both bounds positive or both negative) → `supported`.
4. Otherwise → `partially_supported`.

Default result (Jamshedpur 1991–2025): slope **+0.31 °C/decade**, 95% CI **+0.19 to +0.42 °C/decade**, total fitted change **+1.04 °C**, warmest year 2016 (27.3 °C), coolest 1992 (25.6 °C) → **supported**.

### 3.2 `climate-rainfall-compare` — Which city receives more average annual rainfall?
**Inputs:** City A, City B, start year, end year. **Method:** mean of complete annual rainfall totals (sum of daily values per year) for each city, plus year-by-year comparison on shared complete years.

Rules, checked in order:

1. Fewer than **5** complete rainfall years for either city → `insufficient_data`.
2. Difference `< 5%` of the drier city's mean → `partially_supported`.
3. At least **5 shared** complete years and the wetter city wins **≥ 60%** of shared years → `supported`.
4. Otherwise → `partially_supported`.

Notes: a shared year is a year in which both cities have complete precipitation. A year counts as tied if the totals differ by less than 0.05 mm. This rule never returns `not_supported`: “not supported” would require a meaningful difference in the opposite direction, which this comparison is not framed as testing.

Default result (Jamshedpur vs Ranchi 1991–2025): Ranchi **1,338.1 mm/year**, Jamshedpur **1,233.6 mm/year**, difference **+8.5%** of the drier mean, Ranchi wetter in **27 of 35** shared years (77%) → **supported**.

### 3.3 `climate-baseline-anomaly` — How does the recent period compare with a chosen baseline?
**Inputs:** city, baseline start/end year, recent start/end year. **Method:** baseline mean of complete annual mean temperatures; recent mean; `anomaly = recent mean − baseline mean`; count of recent years strictly above (or below) the baseline.

Rules, checked in order:

1. Fewer than **10** complete baseline years or fewer than **5** complete recent years, or any mean unavailable → `insufficient_data`.
2. `|anomaly| < 0.15 °C` → `not_supported`.
3. `|anomaly| ≥ 0.3 °C` **and** **≥ 70%** of recent years on the same side of the baseline as the anomaly → `supported`.
4. Otherwise (0.15–0.3 °C, or < 70% consistency) → `partially_supported`.

Default result (Jamshedpur, baseline 1991–2020 mean 26.2 °C, recent 2014–2025): anomaly **+0.46 °C**, **11 of 12** recent years above the baseline (92%) → **supported**.

### 3.4 `space-earth-sized` — Does “Earth-sized” mean “Earth-like”?
**Inputs:** all planets in the snapshot. **Scope:** Earth-sized defined as radius 0.8–1.4 R⊕ (ASTRION working definition).

Rule: if at least one Earth-sized planet has a reported equilibrium temperature → `not_supported` for the claim “Earth-sized implies Earth-like”, because radius alone does not establish surface conditions or habitability (equilibrium temperatures of Earth-sized planets span a huge range and many masses are estimated). Otherwise → `insufficient_data`.

Default result: **764** Earth-sized planets; **723** have an equilibrium temperature (range 148–6,911 K, median 910 K); **34** fall in 200–350 K; **590 of 764** masses are labelled `M-R relationship` (estimated, not measured) → **not_supported**.

### 3.5 `space-trappist-differences` — How do the TRAPPIST-1 planets differ from one another?
**Inputs:** TRAPPIST-1 planets in the snapshot.

Rule: if at least one planet is found and every planet has a reported period and equilibrium temperature → `supported` (the comparison can be made); otherwise → `insufficient_data`.

Default result: **7** planets, periods **1.51–18.77 days**, incident stellar flux **0.14–4.15 S⊕**, equilibrium temperature **171.7–397.6 K** → **supported**. The app presents these as reported differences in orbit and irradiation; it makes no habitability claim.

### 3.6 `space-shorter-period` — How many selected planets orbit faster than Earth?
**Inputs:** selected planets (default suggested five) and Earth's sidereal period 365.256 days. Each selected planet has an Earth row for comparison in the chart.

Rules, checked in order:

1. No selected planet has a reported period → `insufficient_data`.
2. Any selected planet lacks a reported period → `partially_supported`.
3. Otherwise → `supported` (the count of selected planets with period shorter than 365.256 days is computed).

Default result: **3 of 5** selected planets have periods shorter than Earth's → **supported**.

---

## 4. Explanation generation

- Each investigation has three explanation texts per language (`beginner`, `student`, `advanced`) generated by template functions in `src/engine/explanations/`.
- Templates receive computed values and insert them with formatting helpers. Templates contain no literal result numbers and branch only on computed inputs, language and level.
- Changing the explanation level or language changes wording only; the classification, findings and evidence table remain identical.
- There is no language model anywhere in the pipeline.

## 5. Own-words question matching

`matchGuidedQuestion(query)` in `src/engine/reasoning/index.ts` is an ordered rule table. Each rule lists keyword groups; all groups must be present for the rule to match. It returns a match with the matched keywords, or `null`. The UI displays “Keyword match” for a match and “Not supported” otherwise, listing example questions and never guessing.

## 6. Visualisations and optional live data (outside the engine)

These features are presentation or context only; none of them is an input to any function in `src/engine/`.

### 6.1 Proportional size comparisons
- `PlanetSizeComparison` draws circles whose diameters are proportional to the reported radius in Earth radii (or a clearly stated cell size when a planet's radius is missing). Earth is always shown as a reference.
- A planet with no reported radius is drawn as a dashed placeholder outline labelled as missing — it is never given a default or zero radius.
- Radii are used for size only; they say nothing about surface conditions or habitability.

### 6.2 Orbital-timing simulator
- `OrbitSimulator` is an educational circular-orbit schematic. Each body's angular speed is proportional to `1 / period` using the **reported orbital period** in days, so relative timing is real even though orbit radii and eccentricities are not to scale.
- Bodies without a reported period are listed as omitted with a count; they are not assigned an invented period.
- The simulator is labelled “schematic, not current positions”. It supports play/pause, speed (0.25×, 1×, 4×, 16×), selection and reset; it pauses automatically when offscreen, when the tab is hidden or when reduced motion is requested.

### 6.3 Interactive globe
- `EarthVisual` renders the bundled NASA Blue Marble day texture and NASA Earth at Night (Black Marble 2016) night-lights texture on a sphere with Three.js (`three`, MIT) and a custom lighting/atmosphere shader, lazy-loaded so the 3D chunk is only fetched when needed (CSS fallback when WebGL is unavailable or a context is lost). If the optional night-lights texture fails to load, the shader keeps its procedural night side.
- City markers are projected from the **published coordinates of the eight cities in the climate snapshot**; they are not read from the images. Marker visibility and screen position on the near side are computed by `src/components/earthMath.ts` from the same rotation, tilt, parallax and zoom state that drives the Three.js scene, and markers on the far side are hidden.
- The default lighting is a fixed illustrative studio sun so the hero stays bright at any UTC time. The optional **Day / night** button (off by default) enables an approximate live terminator derived from the current UTC time using NOAA's fractional-year solar equations: `γ = 2π · (ms since 1 January 00:00 UTC − 12 h) / year length`, the equation of time `EoT = 229.18·(0.000075 + 0.001868cosγ − 0.032077sinγ − 0.014615cos2γ − 0.040849sin2γ)` minutes, solar declination `δ = 0.006918 − 0.399912cosγ + 0.070257sinγ − 0.006758cos2γ + 0.000907sin2γ − 0.002697cos3γ + 0.00148sin3γ` radians, subsolar latitude `δ` in degrees and subsolar longitude `180° − (UTC minutes of day + EoT)/4`. The subsolar point is refreshed once a minute while the tab is visible and rotated with the globe orientation so the terminator stays fixed on the geography. This is an illustrative low-precision approximation (roughly a fraction of a degree), not a measurement, and it never enters any weather, climate or reasoning calculation. The exact math is unit-tested in `src/tests/earthMath.test.ts` (solstices, equinoxes, UTC time-of-day longitude, unit sun vector and alignment with the projected subsolar point).
- The globe supports drag with inertia, clamped zoom (buttons, keyboard `+`/`-`, pinch), reset (`Home`/`0` or button), focus-on-city, arrow-key rotation, cursor-follow parallax for mouse/pen, and keyboard-accessible city markers. Parallax freezes over markers/buttons and while dragging, is disabled for touch and reduced motion, and is applied identically to the sphere and the DOM markers. While the user has enabled the opt-in ISS tracker, its latest verbatim returned coordinates also place one labelled marker on the Landing globe (no interpolation, orbit or ground track). Rotation pauses while the pointer is interacting, when offscreen, when the tab is hidden and when reduced motion is preferred. The globe is illustrative and carries no dataset layer.

### 6.4 Current weather and ISS tracker
- Current weather displays values returned by the Open-Meteo Forecast API without transformation beyond rounding for presentation; missing values stay missing. It is explicitly labelled model-derived, separate from climate analysis, and never used as evidence or as a classification input. The panel auto-refreshes at most every 10 minutes while visible and caches responses for 10 minutes.
- The ISS tracker is off by default and displays the latitude, longitude, altitude, velocity and timestamp returned by wheretheiss.at verbatim, refreshing at most every 30 seconds while enabled and visible; it does not interpolate positions, draw a trajectory from an estimated orbit, or show values when no response has been received. The same verbatim coordinates place one labelled marker on the Landing globe while tracking is enabled.
- The reasoning engine, its tests and its classification thresholds are unchanged by these features.

### 6.5 Evidence read-aloud
- The optional **Read aloud** control in the Evidence explanation card uses the browser Web Speech API to read only the visible result: the question, the localized classification label (for example “Supported by the selected evidence”), the conclusion statement and the explanation paragraphs for the selected language and level. It adds no new numbers, claims or evidence and is never an input to any calculation.
- Language tags are `en-IN` for English and `hi-IN` for Hindi; speech is cancelled when the result, explanation level or language changes, when the user presses **Stop**, and on unmount. If the browser exposes no speech synthesis, the control is disabled with an explanatory label and the rest of the page works normally.

## 7. What ASTRION does not claim

- **No causal claims from local trends.** A warming trend in a city does not show why it warmed. The datasets contain no emissions, aerosol, land-use or atmospheric-composition variables, so ASTRION never attributes a trend to a cause.
- **No future predictions.** Trends describe the selected past period only. A fitted line is a summary, not a forecast, and the app produces no projections.
- **A local trend is not a global trend.** Eight Indian cities cannot represent the country or the planet; gridded ERA5 values describe a ~0.25° cell and may differ from a local weather station.
- **No habitability or Earth-like claims.** Radius and equilibrium temperature alone cannot establish habitability. “Earth-sized” is only a size label; equilibrium temperature is a blackbody estimate, not a surface temperature.
- **Detection bias in the exoplanet catalogue.** Transit and radial-velocity surveys find some kinds of planets more easily than others, so catalogue counts and distributions reflect survey sensitivity as well as nature.
- **No causal claims about exoplanets.** Differences between planets (for example within TRAPPIST-1) are described as reported differences in measured or derived parameters.

## 8. Changing a rule

If you change a threshold or formula:
1. Update the engine in `src/engine/`.
2. Update `src/pages/Sources.tsx`, this document and the explanation templates if affected.
3. Update or add boundary tests in `src/tests/reasoning.test.ts` (both sides of each threshold) and re-run `npm run typecheck && npm run lint && npm test`.
4. If real-data default values change, update the anchored assertions in `src/tests/` and `e2e/` and the defaults recorded in this document.
