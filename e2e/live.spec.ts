import { test, expect } from './fixtures';
import { openRoute } from './helpers';

test.describe('Optional live panels and interactive globe', () => {
  test('Climate Lab shows current weather separately and globe markers change the city', async ({ page }) => {
    await openRoute(page, '/climate');
    const weather = page.getByTestId('climate-weather-panel');
    await expect(weather).toBeVisible();
    await expect(weather).toHaveAttribute('data-status', 'ready', { timeout: 10_000 });
    await expect(page.getByTestId('climate-weather-temp')).toContainText('24.6');
    await expect(weather).toContainText(/forecast model/i);
    // Current weather is explicitly separated from the historical analysis.
    await expect(page.locator('main')).toContainText(/never used as evidence of climate change/i);
    // The bundled historical analysis is unaffected by the live current-weather call.
    await expect(page.getByTestId('climate-origin')).toHaveAttribute('data-origin', 'bundled');
    await expect(page.getByTestId('annual-table')).toBeVisible();

    // Selecting a city marker on the globe updates the URL, city select and weather panel.
    // Move the pointer over the marker first: hovering pauses globe rotation so it can be clicked precisely.
    const delhiMarker = page.locator('[data-city-marker="delhi"]');
    await expect(delhiMarker).toBeVisible();
    const box = await delhiMarker.boundingBox();
    expect(box).not.toBeNull();
    if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await delhiMarker.click();
    await expect(page).toHaveURL(/city=delhi/);
    await expect(page.getByLabel('City', { exact: true })).toHaveValue('delhi');
    await expect(weather).toContainText('Delhi');
    await expect(weather).toHaveAttribute('data-status', 'ready', { timeout: 10_000 });
  });

  test('Dashboard shows the selected city current weather and refresh control', async ({ page }) => {
    await openRoute(page, '/dashboard');
    const weather = page.getByTestId('dashboard-weather-panel');
    await expect(weather).toBeVisible({ timeout: 15_000 });
    await expect(weather).toHaveAttribute('data-status', 'ready', { timeout: 10_000 });
    await expect(page.getByTestId('dashboard-weather-temp')).toContainText('24.6');
    await expect(page.getByTestId('dashboard-weather-refresh')).toBeEnabled();
    await expect(page.locator('main')).toContainText(/Jamshedpur/);
  });

  test('ISS tracker is opt-in and shows the returned position without inventing values', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await openRoute(page, '/');
    await expect(page.getByTestId('landing-iss-tracker')).toContainText(/Off by default/i);
    // No ISS values are shown before opting in.
    await expect(page.getByTestId('landing-iss-tracker')).not.toContainText('421.5');
    await page.getByTestId('landing-iss-toggle').click();
    await expect(page.getByTestId('landing-iss-tracker')).toContainText('421.5 km', { timeout: 10_000 });
    await expect(page.getByTestId('landing-iss-tracker')).toContainText('18.42°N, 84.13°E');
    await expect(page.getByTestId('landing-iss-tracker')).toContainText(/wheretheiss\.at/);
    await expect(page.getByTestId('landing-iss-toggle')).toHaveAttribute('aria-pressed', 'true');
    // The returned coordinates also place a labelled marker on the globe.
    await expect(page.locator('[data-satellite-marker="iss"]')).toBeVisible();
    await page.getByTestId('landing-iss-toggle').click();
    await expect(page.locator('[data-satellite-marker="iss"]')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('globe offers approximate live day/night lighting and keyboard controls', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await openRoute(page, '/');
    const globe = page.locator('[data-earth-mode]');
    await expect(globe).toHaveAttribute('data-earth-lighting', 'studio');
    // Both Playwright projects provide WebGL2; the globe must not silently fall back after its texture loads.
    await expect(globe).toHaveAttribute('data-earth-mode', 'webgl', { timeout: 15_000 });
    const toggle = page.getByTestId('earth-day-night');
    await expect(toggle).toBeEnabled();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(globe).toHaveAttribute('data-earth-lighting', 'live');
    // Arrow keys turn the focused globe without scrolling the page or throwing.
    await globe.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('-');
    await expect(globe).toBeFocused();
    expect(errors).toEqual([]);
  });

  test('failed current-weather lookup shows a graceful message and keeps the bundled analysis', async ({ page }) => {
    await page.route('**/api.open-meteo.com/v1/forecast**', (route) => route.fulfill({ status: 503, body: 'unavailable' }));
    await openRoute(page, '/climate');
    const error = page.getByTestId('climate-weather-error');
    await expect(error).toBeVisible({ timeout: 10_000 });
    await expect(error).toContainText(/could not be loaded/i);
    await expect(error).toContainText(/bundled climate snapshot/i);
    await expect(page.getByTestId('climate-origin')).toHaveAttribute('data-origin', 'bundled');
    // The bundled annual table still renders its real values (e.g. Jamshedpur 2025 rainfall).
    await expect(page.getByTestId('annual-table')).toContainText('1,837.6');
  });
});
