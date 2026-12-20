import { readFileSync } from 'node:fs';
import type { Download } from '@playwright/test';
import { test, expect } from './fixtures';
import { collectErrors, openRoute, runGuided } from './helpers';

async function downloadText(download: Download): Promise<string> {
  const path = await download.path();
  return readFileSync(path, 'utf8');
}

test.describe('Datasets page', () => {
  test('shows dataset provenance, completeness metadata, and exports both snapshots as CSV', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'file downloads are covered once; UI checks run on both projects');
    const errors = collectErrors(page);
    await openRoute(page, '/datasets');
    await expect(page.locator('main')).toContainText(/Open-Meteo/);
    await expect(page.locator('main')).toContainText(/NASA Exoplanet Archive/);
    await expect(page.locator('main')).toContainText(/12,784/);
    await expect(page.locator('main')).toContainText(/6,488/);

    const climatePromise = page.waitForEvent('download');
    await page.getByTestId('download-climate-summary').click();
    const climate = await climatePromise;
    expect(climate.suggestedFilename()).toBe('astrion-climate-annual-all-cities.csv');
    const climateLines = (await downloadText(climate)).replace(/^\uFEFF/, '').trim().split('\n');
    // 8 cities × 35 years = 280 data rows + header.
    expect(climateLines).toHaveLength(281);
    expect(climateLines[0]).toBe('city_id,city,state,year,days,mean_temp_c,mean_tmax_c,mean_tmin_c,rainfall_total_mm,rainy_days,temp_complete,precip_complete');

    const exoPromise = page.waitForEvent('download');
    await page.getByTestId('download-exoplanets-csv').click();
    const exo = await exoPromise;
    expect(exo.suggestedFilename()).toBe('astrion-exoplanets-snapshot.csv');
    const exoLines = (await downloadText(exo)).replace(/^\uFEFF/, '').trim().split('\n');
    expect(exoLines).toHaveLength(6489);
    expect(exoLines[0]).toMatch(/^name,host,discovery_year,discovery_method,radius_rearth/);
    expect(errors).toEqual([]);
  });

  test('imports a local CSV with Papa Parse and shows a preview without uploading', async ({ page }) => {
    await openRoute(page, '/datasets');
    const csv = 'year,mean_temp_c,rainfall_mm\n1991,26.0,1066.4\n1992,25.6,\n1993,26.1,1200\n';
    await page.locator('#csv-file').setInputFiles({ name: 'my-export.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    const preview = page.getByTestId('import-preview');
    await expect(preview).toBeVisible();
    await expect(preview).toContainText('my-export.csv');
    await expect(preview).toContainText('3 rows');
    await expect(preview).toContainText('3 columns');
    await expect(preview).toContainText('1992');
    await expect(preview).toContainText('No parse errors were reported for the previewed rows.');

    // Clearing removes the preview.
    await page.getByRole('button', { name: /Clear imported preview/i }).click();
    await expect(page.getByTestId('import-preview')).toHaveCount(0);
  });

  test('reports a problem for a CSV file with no header columns', async ({ page }) => {
    await openRoute(page, '/datasets');
    await page.locator('#csv-file').setInputFiles({ name: 'empty.csv', mimeType: 'text/csv', buffer: Buffer.from('') });
    await expect(page.locator('main [role="alert"]')).toContainText(/No header row was found/i);
    await expect(page.getByTestId('import-preview')).toHaveCount(0);
  });
});

test.describe('Compare Studio', () => {
  test('compares two cities, two periods and a planet selection with real computed tables', async ({ page }) => {
    const errors = collectErrors(page);
    await openRoute(page, '/compare');
    const cityTable = page.getByTestId('city-compare-table');
    await expect(cityTable).toBeVisible({ timeout: 20_000 });
    await expect(cityTable).toContainText('1,233.6');
    await expect(cityTable).toContainText('1,338.1');
    await expect(cityTable).toContainText('Jamshedpur');
    await expect(cityTable).toContainText('Ranchi');

    // Switch tabs via the segmented control.
    await page.getByRole('button', { name: 'Two periods', exact: true }).click();
    await expect(page).toHaveURL(/tab=periods/);
    const periodTable = page.getByTestId('period-compare-table');
    await expect(periodTable).toBeVisible();
    await expect(periodTable.locator('tbody tr').first()).toBeVisible();

    await page.getByRole('button', { name: 'Exoplanets', exact: true }).click();
    await expect(page).toHaveURL(/tab=planets/);
    const planetTable = page.getByTestId('planet-compare-table');
    await expect(planetTable).toBeVisible();
    for (const name of ['TRAPPIST-1 e', 'Proxima Cen b', 'Kepler-442 b', 'Kepler-452 b', '55 Cnc d']) {
      await expect(planetTable).toContainText(name);
    }
    await expect(page.locator('main')).toContainText(/Earth/i);
    expect(await page.locator('svg.recharts-surface').count()).toBeGreaterThanOrEqual(1);
    expect(errors).toEqual([]);
  });

  test('city comparison updates when cities change and links to the classified evidence', async ({ page }) => {
    await openRoute(page, '/compare?tab=cities');
    const table = page.getByTestId('city-compare-table');
    await expect(table).toBeVisible({ timeout: 20_000 });
    await page.getByLabel('City B', { exact: true }).selectOption('chennai');
    await expect(page).toHaveURL(/b=chennai/);
    await expect(table).toContainText('Chennai');
    await expect(table).not.toContainText('Ranchi');
    const link = page.getByRole('link', { name: /Open classified rainfall comparison/i });
    await expect(link).toHaveAttribute('href', /#\/evidence\?q=climate-rainfall-compare/);
  });
});

test.describe('Missions', () => {
  test('saves a draft, requires a meaningful answer to complete, and persists progress', async ({ page }) => {
    page.on('dialog', (dialog) => dialog.accept());
    await openRoute(page, '/missions');
    await expect(page.getByTestId('mission-detail')).toBeVisible();
    const answer = page.getByTestId('mission-answer');
    await expect(answer).toBeVisible();
    // Completion is blocked until the answer has at least 20 characters.
    await expect(page.getByTestId('complete-mission')).toBeDisabled();
    await answer.fill('Too short');
    await expect(page.getByTestId('complete-mission')).toBeDisabled();
    await expect(page.getByTestId('save-mission-draft')).toBeEnabled();
    await page.getByTestId('save-mission-draft').click();
    await expect(page.getByTestId('mission-status')).toBeVisible();

    await answer.fill('Jamshedpur warmed by about 0.3 °C per decade, and the confidence interval stays above zero.');
    await expect(page.getByTestId('complete-mission')).toBeEnabled();
    await page.getByTestId('complete-mission').click();
    await expect(page.getByTestId('mission-status')).toContainText(/marked complete/i);
    await expect(page.getByTestId('mission-warming-detective')).toContainText(/Completed/i);

    // Another mission can be selected from the list.
    await page.getByTestId('mission-rainfall-duel').click();
    await expect(page).toHaveURL(/m=rainfall-duel/);
    await expect(page.getByTestId('mission-detail')).toBeVisible();

    // Progress survives a reload (stored locally).
    await page.reload();
    await expect(page.getByTestId('mission-warming-detective')).toContainText(/Completed/i);
  });

  test('reopening a completed mission returns it to in-progress', async ({ page }) => {
    await openRoute(page, '/missions');
    await page.getByTestId('mission-answer').fill('A sufficiently long answer for the mission notebook.');
    await page.getByTestId('complete-mission').click();
    await expect(page.getByTestId('mission-warming-detective')).toContainText(/Completed/i);
    await page.getByRole('button', { name: /Reopen/i }).click();
    await expect(page.getByTestId('mission-warming-detective')).not.toContainText(/Completed/i);
    await expect(page.getByTestId('mission-status')).toBeVisible();
  });
});

test.describe('Learn page', () => {
  test('searches and filters the glossary and expands a term', async ({ page }) => {
    await openRoute(page, '/learn');
    const list = page.getByTestId('glossary-list');
    await expect(list).toBeVisible();
    const allCount = await list.locator(':scope > li').count();
    expect(allCount).toBeGreaterThanOrEqual(20);

    await page.getByTestId('glossary-search').fill('confidence interval');
    await expect(list.locator(':scope > li')).toHaveCount(1);
    await expect(list).toContainText(/95% confidence interval/i);

    await page.getByTestId('glossary-search').fill('zzzznotaterm');
    await expect(page.getByTestId('glossary-list')).toHaveCount(0);
    await expect(page.locator('main')).toContainText(/No glossary term matches/i);

    await page.getByTestId('glossary-search').fill('');
    await page.getByTestId('glossary-cat-climate').click();
    const climateCount = await page.getByTestId('glossary-list').locator(':scope > li').count();
    expect(climateCount).toBeGreaterThan(0);
    expect(climateCount).toBeLessThan(allCount);
    await page.getByTestId('glossary-cat-all').click();
    await expect(page.getByTestId('glossary-list').locator(':scope > li')).toHaveCount(allCount);

    // The first term is expanded by default; clicking toggles it closed and open again.
    const firstTerm = page.getByTestId('glossary-list').locator('button[aria-expanded]').first();
    await expect(firstTerm).toHaveAttribute('aria-expanded', 'true');
    await firstTerm.click();
    await expect(firstTerm).toHaveAttribute('aria-expanded', 'false');
    await firstTerm.click();
    await expect(firstTerm).toHaveAttribute('aria-expanded', 'true');
  });
});

test.describe('Settings page', () => {
  test('applies and persists language, level and accessibility preferences', async ({ page }) => {
    await openRoute(page, '/settings');
    const root = page.locator('html');
    await page.getByTestId('language-hi').click();
    await expect(root).toHaveAttribute('lang', 'hi');
    await expect(page.getByTestId('settings-status')).toContainText(/हिंदी/);
    // Interface really switches language (heading is in Hindi).
    await expect(page.locator('h1').first()).toContainText(/सेटिंग्स/);
    await page.getByTestId('language-en').click();
    await expect(root).toHaveAttribute('lang', 'en');

    await page.getByTestId('level-advanced').click();
    await page.getByTestId('textsize-xlarge').click();
    await page.getByTestId('contrast-high').click();
    await page.getByTestId('motion-reduce').click();
    await expect(root).toHaveAttribute('data-text-size', 'xlarge');
    await expect(root).toHaveAttribute('data-contrast', 'high');
    await expect(root).toHaveAttribute('data-motion', 'reduce');

    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('astrion:preferences') ?? '{}'));
    expect(stored.state).toMatchObject({ language: 'en', explanationLevel: 'advanced', textSize: 'xlarge', contrast: 'high', motion: 'reduce' });

    // Preferences survive a reload and are applied before the page paints.
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-text-size', 'xlarge');
    await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
    await page.getByTestId('level-advanced').click();
    await expect(page.getByTestId('level-advanced')).toBeChecked();
  });

  test('resets preferences, saved investigations, mission progress and recents after confirmation', async ({ page }) => {
    // Create data in each store first.
    await runGuided(page, 'climate-temperature-trend');
    await page.getByTestId('save-investigation').click();
    await expect(page.getByTestId('save-confirmation')).toBeVisible();
    await openRoute(page, '/missions');
    await page.getByTestId('mission-answer').fill('A valid hypothesis answer that is long enough.');
    await page.getByTestId('save-mission-draft').click();
    await expect(page.getByTestId('mission-status')).toBeVisible();

    await openRoute(page, '/settings');
    await page.getByTestId('level-advanced').click();
    await expect(page.getByTestId('settings-status')).toBeVisible();

    // Preference reset (confirm dialog can be cancelled first).
    await page.getByTestId('reset-preferences').click();
    await page.getByTestId('cancel-settings-action').click();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('astrion:preferences') ?? '{}').state.explanationLevel)).toBe('advanced');
    await page.getByTestId('reset-preferences').click();
    await page.getByTestId('confirm-settings-action').click();
    await expect(page.getByTestId('settings-status')).toBeVisible();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('astrion:preferences') ?? '{}').state.explanationLevel)).toBe('student');

    await page.getByTestId('reset-investigations').click();
    await page.getByTestId('confirm-settings-action').click();
    await expect(page.getByTestId('reset-investigations')).toBeDisabled();

    await page.getByTestId('reset-missions').click();
    await page.getByTestId('confirm-settings-action').click();
    await expect(page.getByTestId('reset-missions')).toBeDisabled();

    await page.getByTestId('reset-recents').click();
    await page.getByTestId('confirm-settings-action').click();
    await expect(page.getByTestId('reset-recents')).toBeDisabled();

    // Verify effects on the other pages.
    await page.goto('/#/investigations');
    await expect(page.getByText('No saved investigations yet')).toBeVisible();
    await page.goto('/#/missions');
    await expect(page.getByTestId('mission-warming-detective')).toContainText(/Not started/i);
  });
});

test.describe('Landing, Dashboard, Sources and About', () => {
  test('landing call-to-action opens the guided demo and dashboard shows live summary cards', async ({ page }) => {
    await openRoute(page, '/');
    await page.getByTestId('cta-guided-demo').click();
    await expect(page).toHaveURL(/#\/evidence\?q=climate-temperature-trend/);
    await expect(page.getByTestId('evidence-result')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('conclusion-banner').locator('[data-classification="supported"]')).toBeVisible();

    await openRoute(page, '/dashboard');
    await expect(page.locator('main')).toContainText(/Jamshedpur/);
    await expect(page.locator('main')).toContainText(/12,784|6,488/);
  });

  test('sources page documents formulas and thresholds, and about page is honest about method', async ({ page }) => {
    await openRoute(page, '/sources');
    const sourcesText = await page.locator('main').innerText();
    expect(sourcesText).toMatch(/Open-Meteo/);
    expect(sourcesText).toMatch(/ERA5/);
    expect(sourcesText).toMatch(/NASA Exoplanet Archive/);
    expect(sourcesText).toMatch(/0\.8/);
    expect(sourcesText).toMatch(/1\.4/);
    expect(sourcesText).toMatch(/No AI model writes the explanations/i);
    expect(sourcesText).toMatch(/open-source reasoning engine/i);

    await openRoute(page, '/about');
    const aboutText = await page.locator('main').innerText();
    expect(aboutText.length).toBeGreaterThan(400);
    expect(aboutText.toLowerCase()).toMatch(/not an ai chatbot|deterministic|template/);
    expect(aboutText).toMatch(/NASA Exoplanet Archive/);
  });
});
