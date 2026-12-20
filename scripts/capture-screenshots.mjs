/**
 * QA screenshot capture for ASTRION.
 * Requires `npm run build` and a preview server on http://127.0.0.1:4173.
 * Usage: node scripts/capture-screenshots.mjs [outDir=final] [routes=landing,climate,...]
 * Writes docs/screenshots/<outDir>/{desktop-1440,laptop-1366,mobile-390}/<route>.png
 * and full-page captures of the five showcase routes to
 * docs/screenshots/<outDir>/full/{desktop-1440,mobile-390}/<route>.png.
 */
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const outDir = process.argv[2] || 'final';
const only = process.argv[3] ? process.argv[3].split(',') : null;
const routes = [
  ['landing', '/'],
  ['dashboard', '/dashboard'],
  ['climate', '/climate'],
  ['space', '/space'],
  ['evidence', '/evidence'],
  ['missions', '/missions'],
  ['compare', '/compare'],
  ['datasets', '/datasets'],
  ['sources', '/sources'],
  ['learn', '/learn'],
  ['investigations', '/investigations'],
  ['settings', '/settings'],
];
const showcase = new Set(['landing', 'dashboard', 'climate', 'space', 'evidence']);
const viewports = [
  ['desktop-1440', { width: 1440, height: 900 }],
  ['laptop-1366', { width: 1366, height: 768 }],
  ['mobile-390', { width: 390, height: 844 }],
];

const shot = JSON.parse(
  JSON.stringify({
    latitude: 22.8,
    longitude: 86.2,
    elevation: 150,
    timezone: 'Asia/Kolkata',
    current: {
      time: '2026-12-19T12:00',
      temperature_2m: 24.6,
      relative_humidity_2m: 58,
      apparent_temperature: 25.1,
      precipitation: 0,
      weather_code: 2,
      wind_speed_10m: 8.4,
      wind_direction_10m: 135,
      is_day: 1,
    },
    daily: { sunrise: ['2026-12-19T06:24'], sunset: ['2026-12-19T17:12'] },
    hourly: {
      time: Array.from({ length: 24 }, (_, i) => `2026-12-19T${String(i).padStart(2, '0')}:00`),
      temperature_2m: Array.from({ length: 24 }, (_, i) => 22 + 4 * Math.sin(((i - 6) / 24) * 2 * Math.PI)),
      precipitation_probability: Array.from({ length: 24 }, (_, i) => (i * 7) % 35),
      weather_code: Array.from({ length: 24 }, () => 2),
    },
  }),
);

const browser = await chromium.launch();
for (const [name, viewport] of viewports) {
  mkdirSync(`docs/screenshots/${outDir}/${name}`, { recursive: true });
  const withFull = name === 'desktop-1440' || name === 'mobile-390';
  if (withFull) mkdirSync(`docs/screenshots/${outDir}/full/${name}`, { recursive: true });
  const ctx = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    isMobile: name === 'mobile-390',
    hasTouch: name === 'mobile-390',
  });
  const page = await ctx.newPage();
  await page.route('**/api.open-meteo.com/v1/forecast**', (r) =>
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(shot) }),
  );
  for (const [routeName, path] of routes) {
    if (only && !only.includes(routeName)) continue;
    await page.goto(`http://127.0.0.1:4173/#${path}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(routeName === 'landing' ? 2600 : 1200);
    await page.screenshot({ path: `docs/screenshots/${outDir}/${name}/${routeName}.png`, fullPage: false });
    if (withFull && showcase.has(routeName)) {
      await page.screenshot({ path: `docs/screenshots/${outDir}/full/${name}/${routeName}.png`, fullPage: true });
    }
  }
  await ctx.close();
}
await browser.close();
console.log('done', outDir);
