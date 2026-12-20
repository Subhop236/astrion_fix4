# ASTRION live NASA integration

## Enabled sources

- **NASA EONET v3** — open natural-event metadata from `https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=40&days=30`. ASTRION shows the latest event geometry timestamp, category, title and event/source URL. EONET records are curated event reports, not climate-trend measurements.
- **NASA EPIC** — latest natural-colour metadata from `https://epic.gsfc.nasa.gov/api/natural`; the image is built using the documented archive hierarchy. EPIC is a series of captured images, not a live video stream. The interface labels the image capture timestamp and instrument.
- **NASA CCMC DONKI** — CME, solar-flare and geomagnetic-storm records from `https://ccmc.gsfc.nasa.gov/DONKI-API/get/{CME|FLR|GST}`. Date range is the previous seven UTC days through today. The September 30, 2026 migration to the `ccmc.gsfc.nasa.gov/DONKI-API/get/` base is reflected here.

## Runtime behaviour

The switch is OFF by default. Enabling it fetches all configured feeds immediately and refreshes at source-appropriate intervals while the page is visible: EONET and DONKI are polled every 15 minutes, while EPIC metadata is cached for six hours because it is a captured imagery product rather than a continuous feed. Disabling it clears the polling interval and aborts the current request. The most recent successful snapshot is retained in localStorage and remains available while the switch is off. Requests have an 18-second timeout; individual DONKI endpoints and the other providers are isolated so partial connectivity is reported accurately.

A source is marked successful only after an HTTP-success response and valid JSON shape. `retrievedAt` is the ASTRION retrieval timestamp; EONET geometry time, DONKI event time and EPIC image capture date remain separate source timestamps. The feeds do not provide a common source-publication timestamp, so ASTRION does not invent one.

## Credentials, CORS and deployment

EONET and EPIC are accessed through their documented public endpoints. The CCMC DONKI API is accessed using its current public API base. No private credential is embedded in the browser bundle. If a future deployment requires a private NASA API key, implement a same-origin server-side proxy and keep the key in server environment secrets; do not use a `VITE_` variable for a secret. Browser CORS policy is controlled by NASA endpoints and cannot be bypassed safely from client code. A blocked request is surfaced as a source error rather than being treated as a successful connection.

## Official references

- https://eonet.gsfc.nasa.gov/docs/v3
- https://epic.gsfc.nasa.gov/about/api
- https://ccmc.gsfc.nasa.gov/tools/DONKI/
- https://ccmc.gsfc.nasa.gov/tools/API/
- https://ccmc.gsfc.nasa.gov/news/major-updates/
