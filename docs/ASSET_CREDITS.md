# Visual asset credits

ASTRION bundles every visual asset locally under `public/assets/` and resolves them through `assetUrl()` in `src/services/data/assets.ts`. Nothing is hot-linked at runtime. The machine-readable provenance manifest is [`public/assets/ATTRIBUTION.json`](../public/assets/ATTRIBUTION.json); this page is the human-readable companion.

**No NASA, ESA, CSA, STScI, Open-Meteo or ECMWF logo is used, and none of these organisations endorses ASTRION.** Illustrative imagery, procedural planet visuals, current weather and the ISS tracker never enter a calculation, chart, finding or classification.

## Bundled raster assets

| Asset | File | Type | Source URL | Creator / credit | Rights | Retrieval | Modifications |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Earth — Blue Marble Shaded Relief and Bathymetry (equirectangular) | `public/assets/earth/earth-blue-marble.jpg` (2048 × 1024 px) | Photo-derived satellite mosaic (illustrative texture, not a measurement layer) | [NASA EOSDIS GIBS WMS `BlueMarble_ShadedRelief_Bathymetry` (EPSG:4326)](https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=BlueMarble_ShadedRelief_Bathymetry&CRS=EPSG:4326&BBOX=-90,-180,90,180&WIDTH=2048&HEIGHT=1024&FORMAT=image/jpeg) | NASA Earth Observatory / NASA EOSDIS GIBS. Blue Marble imagery by Reto Stöckli (NASA Goddard Space Flight Center) and the NASA Blue Marble team, based on MODIS data from NASA's Terra satellite. | NASA media usage guidelines — generally not subject to copyright in the United States; credit NASA and do not imply endorsement. [Policy](https://www.nasa.gov/nasa-brand-center/images-and-media/) | 2026-12-19 | Downloaded as JPEG from the GIBS WMS endpoint in equirectangular projection. Used as the Three.js globe day-side texture with added lighting, day/night terminator and atmospheric shading in the browser. City markers come from the climate snapshot coordinates, not from the image. |
| Earth at Night — Black Marble 2016 city lights (equirectangular) | `public/assets/earth/earth-night-lights.webp` (2048 × 1024 px) | Photo-derived composite of night-time lights (illustrative night-side texture, not a measurement layer) | [NASA Earth Observatory — Earth at Night maps](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/) ([Black Marble 2016 1° JPEG](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144898/BlackMarble_2016_01deg.jpg)) | NASA Earth Observatory / NASA Scientific Visualization Studio. Black Marble 2016 night-lights composite based on Suomi NPP VIIRS data. | NASA media usage guidelines — generally not subject to copyright in the United States; credit NASA and do not imply endorsement. [Policy](https://www.nasa.gov/nasa-brand-center/images-and-media/) | 2026-12-19 | Resized to 2048 × 1024 and encoded as WebP from the NASA Black Marble 2016 1° map in the supplied ASTRION-Globe integration package. Used only as an illustrative night-side texture with the NASA Blue Marble day texture; contrast, tone and lighting effects are applied at runtime in the globe shader. No scientific measurement is derived from it. |
| JWST NIRCam “Cosmic Cliffs” in the Carina Nebula (NGC 3324) | `public/assets/space/carina-nebula.jpg` (1920 × 1111 px) | Photograph (astronomical image; decorative backdrop only) | [NASA Images — carina_nebula](https://images.nasa.gov/details/carina_nebula) ([~large JPEG](https://images-assets.nasa.gov/image/carina_nebula/carina_nebula~large.jpg)) | NASA, ESA, CSA, STScI | NASA media usage guidelines / STScI image usage — credit NASA, ESA, CSA, STScI; not for endorsement. [Policy](https://www.nasa.gov/nasa-brand-center/images-and-media/) | 2026-12-19 | Downloaded the ~large JPEG; used at low opacity as a decorative background behind the landing hero and Space Lab astronomy scenes. No scientific measurement is derived from it. |

For reference, the raw NASA Blue Marble programme page is [NASA Earth Observatory — Blue Marble](https://earthobservatory.nasa.gov/features/BlueMarble), the GIBS documentation is at [NASA GIBS](https://www.earthdata.nasa.gov/eosdis/science-system-description/eosdis-components/gibs), and the night-lights source is [NASA Earth Observatory — Earth at Night](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/).

## Procedural and vector visuals (original, generated in the browser)

These are **illustrations / artistic impressions**, not photographs, and are labelled as such in the interface where they appear. They are MIT-licensed with the rest of ASTRION's source code.

| Visual | Where | Type | How it is produced | Notes / limitations |
| --- | --- | --- | --- | --- |
| Interactive Earth globe (lighting, limb, day/night shading, pointer parallax, markers, optional ISS marker) | `src/components/EarthVisual.tsx`, `src/components/earthMath.ts` | Procedural rendering over the NASA textures | Three.js sphere with a custom shader using the locally bundled equirectangular Blue Marble day texture and Black Marble night-lights texture; fixed studio lighting by default and an optional user-toggled approximate live day/night mode driven by NOAA solar equations; CSS fallback when WebGL is unavailable or a context is lost. | Marker positions use the snapshot latitude/longitude converted with spherical math; no geographic boundaries or measurements are drawn from the textures. The live day/night terminator is illustrative astronomy only and never enters a calculation. When the user enables the opt-in ISS tracker, its verbatim returned coordinates place one labelled marker; no trajectory is drawn. Illustration only. |
| City marker projection and orientation | `src/components/earthMath.ts` | Pure spherical math | Equirectangular texture convention: `(cosφ·cosλ, sinφ, −cosφ·sinλ)`, Y-rotation to centre India then X-tilt; rear-facing markers are hidden. | Unit-tested in `src/tests/earthMath.test.ts`. |
| Procedural planet renders, TRAPPIST-1 stage, proportional size comparison | `src/components/spaceVisuals.tsx`, `src/pages/Space.tsx`, `src/pages/Compare.tsx`, Landing, Dashboard | Procedural SVG / CSS artistic impressions | Deterministic bands, storms, rings, terminator shading and colour palettes derived from planet names and real radius / equilibrium-temperature / period values where shown. | Never photographs of exoplanets; no surface features are claimed. Sizes are proportional to reported radii; orbital paths are labelled schematic. |
| Orbit simulator | `src/components/spaceVisuals.tsx` | Schematic diagram | Orbital periods drive angular speed; radii are illustrative, not to scale. | Labelled schematic; honours reduced motion. |
| Mission covers | `src/pages/Missions.tsx` | Original SVG illustrations | Climate stripes with city skyline, monsoon satellite/rainfall bars, moving baseline line, Earth-size comparison, orbital ellipses. | Decorative covers; data-bearing numbers are computed from the bundled snapshots. |
| Current-weather scene, wind compass, humidity gauge, sunrise–sunset arc, hourly sparkline | `src/components/weather.tsx` | Original SVG illustrations | Condition- and day/night-dependent SVG scenes driven by the live Open-Meteo weather code; instrument gauges and arcs driven by live values. | Current weather is model-derived and never used as climate evidence. |
| Climate stripes, monthly heatmaps, baseline reference-line experiment, evidence charts | `src/components/charts.tsx`, `src/pages/Climate.tsx`, `src/pages/Compare.tsx`, `src/pages/Evidence.tsx`, `src/pages/Investigations.tsx` | Data visualisations | Recharts / SVG drawn from the bundled snapshots via `src/engine/`. | Missing months or values are rendered as hatched/blank gaps, never zero. |
| Brand mark and favicon | `public/assets/brand/astrion-mark.svg`, `public/icons/favicon.svg`, inline `BrandMark` in `src/components/layout.tsx` | Vector identity | Redrawn as clean SVG from the team-supplied ASTRION logo reference: navy geometric A with a double outline, orbit arc rising to a four-point star, slingshot orbit with crescent, planet dots and a wordmark with an orbital O. | `public/assets/brand/astrion-mark.svg` and the favicon use the navy `#213C72` mark on cream `#F4F0E6`; the inline mark switches to light ice-blue on dark cosmos scenes. Decorative identity only; never data. |
| Logo mark, icons | `src/components/layout.tsx`, all pages | Vector | Original `BrandMark` SVG (redrawn from the team-supplied ASTRION logo reference); icons from [Lucide](https://lucide.dev/) (`lucide-react`, ISC licence). | Decorative icons carry `aria-hidden="true"`. |

## Fonts

| Font | Package | Licence | Usage |
| --- | --- | --- | --- |
| Manrope Variable | `@fontsource-variable/manrope` | SIL Open Font License 1.1 | Headings, hero and display copy |
| Inter Variable | `@fontsource-variable/inter` | SIL Open Font License 1.1 | Interface body copy |
| IBM Plex Mono | `@fontsource/ibm-plex-mono` | SIL Open Font License 1.1 | Measurements, formulas, tables |

No font CDN is contacted at runtime.

## Review checklist for adding an asset

1. Save the file under `public/assets/{earth,atmosphere,climate,planets,missions,illustrations,textures}/`.
2. Record `id`, `file`, `title`, `sourceName`, `sourceUrl`, `credit`, `licence`, `licenceUrl`, `retrievedAt`, `dimensions` and `modifications` in `public/assets/ATTRIBUTION.json`, and add a matching row here.
3. State whether it is a photograph, photo-derived illustration or procedural illustration, and how the UI labels it.
4. Confirm the licence allows free educational reuse and attribution, and that no logo or endorsement is implied.
5. Optimise the file (resize/compress) before committing; never hot-link remote images at runtime.
