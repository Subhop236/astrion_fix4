/**
 * Playwright test fixture with deterministic stubs for the optional live APIs.
 *
 * ASTRION auto-refreshes current weather on the Dashboard and Climate Lab when
 * those pages open. Stubbing the keyless Open-Meteo forecast endpoint (and the
 * opt-in ISS endpoint) keeps the end-to-end suite hermetic and independent of
 * internet access; individual tests can still override these routes.
 */
import { test as base, expect, type Page } from '@playwright/test';

export async function mockLiveApis(page: Page): Promise<void> {
  await page.route('**/api.open-meteo.com/v1/forecast**', async (route) => {
    const url = new URL(route.request().url());
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        latitude: Number(url.searchParams.get('latitude') ?? '22.8'),
        longitude: Number(url.searchParams.get('longitude') ?? '86.2'),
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
        daily: {
          sunrise: ['2026-12-19T06:24'],
          sunset: ['2026-12-19T17:12'],
        },
        hourly: {
          time: Array.from({ length: 24 }, (_, h) => `2026-12-19T${String(h).padStart(2, '0')}:00`),
          temperature_2m: Array.from({ length: 24 }, (_, h) => Math.round((18 + 8 * Math.sin(((h - 6) / 24) * Math.PI * 2)) * 10) / 10),
          precipitation_probability: Array.from({ length: 24 }, (_, h) => (h >= 14 && h <= 18 ? 35 : 5)),
          weather_code: Array.from({ length: 24 }, (_, h) => (h >= 14 && h <= 18 ? 61 : 2)),
        },
      }),
    });
  });

  await page.route('**/api.wheretheiss.at/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        name: 'iss',
        id: 25544,
        latitude: 18.42,
        longitude: 84.13,
        altitude: 421.5,
        velocity: 27580.2,
        visibility: 'daylight',
        timestamp: 1797681600,
      }),
    });
  });
}

export const test = base.extend<{ liveApiMock: void }>({
  liveApiMock: [
    async ({ page }, use) => {
      await mockLiveApis(page);
      await use();
    },
    { auto: true },
  ],
});

export { expect };
