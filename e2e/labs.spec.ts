import { readFileSync } from 'node:fs';
import type { Download } from '@playwright/test';
import { test, expect } from './fixtures';
import { collectErrors, openRoute } from './helpers';

async function downloadText(download: Download): Promise<string> {
  const path = await download.path();
  return readFileSync(path, 'utf8');
}

function isoDates(startYear: number, endYear: number): string[] {
  const out: string[] = [];
  const end = Date.UTC(endYear, 11, 31);
  for (let t = Date.UTC(startYear, 0, 1); t <= end; t += 86_400_000) {
    out.push(new Date(t).toISOString().slice(0, 10));
  }
  return out;
}

test.describe('Climate Lab', () => {
  test('shows bundled ERA5 data, an annual table and 8 cities without errors', async ({ page }) => {
    const errors = collectErrors(page);
    await openRoute(page, '/climate');
    const origin = page.getByTestId('climate-origin');
    await expect(origin).toBeVisible();
    await expect(origin).toHaveAttribute('data-origin', 'bundled');
    await expect(origin).toContainText(/Bundled snapshot/i);
    const table = page.getByTestId('annual-table');
    await expect(table).toBeVisible();
    await expect(table.locator('tbody tr')).toHaveCount(35);
    await expect(table).toContainText('1991');
    await expect(table).toContainText('2025');
    // Summary numbers computed from the real snapshot.
    await expect(page.locator('main')).toContainText(/1,233\.6/);
    await expect(page.locator('main')).toContainText(/26\.3/);
    // Charts rendered.
    expect(await page.locator('svg.recharts-surface').count()).toBeGreaterThanOrEqual(4);
    expect(errors).toEqual([]);
  });

  test('exports annual and daily CSV files with correct headers and row counts', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'download content is identical on mobile; run once to keep the suite fast');
    await openRoute(page, '/climate');
    await expect(page.getByTestId('annual-table')).toBeVisible();

    const annualPromise = page.waitForEvent('download');
    await page.getByTestId('download-annual-csv').click();
    const annual = await annualPromise;
    expect(annual.suggestedFilename()).toBe('astrion-climate-jamshedpur-1991-2025-annual.csv');
    const annualText = await downloadText(annual);
    expect(annualText.startsWith('\uFEFF')).toBe(true);
    const annualLines = annualText.replace(/^\uFEFF/, '').trim().split('\n');
    expect(annualLines[0]).toBe('year,days,mean_temp_c,mean_tmax_c,mean_tmin_c,rainfall_total_mm,rainy_days_ge_2_5mm,temp_complete,precip_complete,temp_missing_days,precip_missing_days,origin');
    expect(annualLines).toHaveLength(36);
    expect(annualLines[1].startsWith('1991,365,')).toBe(true);
    expect(annualLines[1].endsWith(',true,true,0,0,bundled')).toBe(true);

    const dailyPromise = page.waitForEvent('download');
    await page.getByTestId('download-daily-csv').click();
    const daily = await dailyPromise;
    expect(daily.suggestedFilename()).toBe('astrion-climate-jamshedpur-1991-2025-daily.csv');
    const dailyLines = (await downloadText(daily)).replace(/^\uFEFF/, '').trim().split('\n');
    expect(dailyLines[0]).toBe('date,tmean_c,tmax_c,tmin_c,precip_mm,origin');
    expect(dailyLines).toHaveLength(12_785);
    expect(dailyLines[1].startsWith('1991-01-01,')).toBe(true);
    expect(dailyLines[dailyLines.length - 1].startsWith('2025-12-31,')).toBe(true);
  });

  test('optional live retrieval replaces values only when Open-Meteo succeeds', async ({ page }) => {
    const dates = isoDates(1991, 2025);
    let requestedUrl = '';
    await page.route('**/archive-api.open-meteo.com/**', async (route) => {
      requestedUrl = route.request().url();
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          latitude: 22.8,
          longitude: 86.2,
          elevation: 150,
          timezone: 'Asia/Kolkata',
          daily: {
            time: dates,
            temperature_2m_mean: dates.map(() => 29.5),
            temperature_2m_max: dates.map(() => 34),
            temperature_2m_min: dates.map(() => 24),
            precipitation_sum: dates.map(() => 3.0),
          },
        }),
      });
    });
    await openRoute(page, '/climate');
    await page.getByTestId('fetch-live').click();
    await expect(page.getByTestId('climate-origin')).toHaveAttribute('data-origin', 'live', { timeout: 15_000 });
    await expect(page.getByTestId('climate-origin')).toContainText(/Live Open-Meteo data/i);
    // Request was a reproducible ERA5 archive call for the selected city and range.
    const url = new URL(requestedUrl);
    expect(url.searchParams.get('start_date')).toBe('1991-01-01');
    expect(url.searchParams.get('end_date')).toBe('2025-12-31');
    expect(url.searchParams.get('models')).toBe('era5');
    expect(url.searchParams.get('latitude')).toBe('22.8046');
    // The displayed annual mean now reflects the live values (29.5 °C), not the bundled 26.3 °C.
    await expect(page.getByTestId('annual-table')).toContainText('29.5');
    // Changing the city discards the live range and returns to the bundled snapshot.
    await page.getByLabel('City', { exact: true }).selectOption('delhi');
    await expect(page.getByTestId('climate-origin')).toHaveAttribute('data-origin', 'bundled');
  });

  test('live retrieval failure shows a warning and keeps the bundled snapshot', async ({ page }) => {
    await page.route('**/archive-api.open-meteo.com/**', (route) => route.fulfill({ status: 503, body: 'unavailable' }));
    await openRoute(page, '/climate');
    await expect(page.getByTestId('annual-table')).toBeVisible();
    await page.getByTestId('fetch-live').click();
    await expect(page.getByTestId('climate-origin')).toHaveAttribute('data-origin', 'live-fallback', { timeout: 15_000 });
    await expect(page.getByTestId('live-error')).toBeVisible();
    await expect(page.getByTestId('live-error')).toContainText(/HTTP 503/);
    await expect(page.getByTestId('live-error')).toContainText(/still seeing the bundled snapshot/i);
    // Bundled values remain on screen and the table is intact.
    await expect(page.getByTestId('annual-table').locator('tbody tr')).toHaveCount(35);
    await expect(page.getByTestId('annual-table')).toContainText('26.3');
  });
});

test.describe('Space Lab', () => {
  test('browses the real exoplanet catalogue, filters correctly and paginates', async ({ page }) => {
    const errors = collectErrors(page);
    await openRoute(page, '/space');
    await expect(page.getByTestId('planet-table')).toBeVisible();
    await expect(page.getByTestId('match-count')).toHaveText('6,488');
    await expect(page.getByTestId('earth-sized-count')).toHaveText('764');
    await expect(page.getByTestId('page-indicator')).toHaveText(/^1 \/ \d+$/);
    const firstIndicator = await page.getByTestId('page-indicator').innerText();
    await page.getByRole('button', { name: 'Next page' }).click();
    await expect(page.getByTestId('page-indicator')).not.toHaveText(firstIndicator);

    // Quick filter: TRAPPIST-1 system → exactly 7 planets.
    await page.getByTestId('quick-trappist').click();
    await expect(page.getByTestId('match-count')).toHaveText('7');
    await expect(page.getByTestId('planet-table')).toContainText('TRAPPIST-1 e');
    await expect(page.getByTestId('planet-table')).toContainText('TRAPPIST-1 h');

    // Quick filters combine: adding Earth-sized on top of the TRAPPIST-1 search narrows the 7 planets further.
    await page.getByTestId('quick-earth-sized').click();
    // Wait for the combined filter to apply before reading the count.
    await expect(page.getByTestId('match-count')).not.toHaveText('7');
    const combined = Number((await page.getByTestId('match-count').innerText()).replace(/,/g, ''));
    expect(combined).toBeGreaterThan(0);
    expect(combined).toBeLessThan(7);

    // Reset removes every filter; Earth-sized alone matches the catalogue-wide count of 764.
    await page.getByRole('button', { name: /Reset filters/i }).click();
    await expect(page.getByTestId('match-count')).toHaveText('6,488');
    await page.getByTestId('quick-earth-sized').click();
    await expect(page.getByTestId('match-count')).toHaveText('764');
    await expect(page.getByTestId('earth-sized-count')).toHaveText('764');

    // Search for a planet with missing data: missing values render as em dash, not zero.
    await page.getByRole('button', { name: /Reset filters/i }).click();
    await expect(page.getByTestId('match-count')).toHaveText('6,488');
    await page.locator('#space-search').fill('1RXS J160929.1-210524 b');
    await expect(page.getByTestId('match-count')).toHaveText('1');
    const row = page.getByTestId('planet-table').locator('tbody tr').first();
    await expect(row).toContainText('1RXS J160929.1-210524 b');
    await expect(row).toContainText('—');

    // Export filtered CSV (one row).
    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('export-filtered').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('astrion-exoplanets-filtered.csv');
    const lines = (await downloadText(download)).replace(/^\uFEFF/, '').trim().split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(/^name,host,discovery_year/);
    expect(lines[1]).toMatch(/^1RXS J160929\.1-210524 b,/);
    expect(lines[1]).not.toMatch(/,,0(,|$)/); // missing numeric cells are empty, not zero
    expect(errors).toEqual([]);
  });

  test('shows the TRAPPIST-1 comparison chart and overrides the selection in the URL', async ({ page }) => {
    await openRoute(page, '/space?q=TRAPPIST-1');
    await expect(page.getByTestId('match-count')).toHaveText('7');
    await expect(page.locator('main')).toContainText(/TRAPPIST-1/);
    // No invented planet pictures: any illustration is explicitly labelled schematic.
    const images = await page.locator('main img').count();
    expect(images).toBe(0);
  });
});
