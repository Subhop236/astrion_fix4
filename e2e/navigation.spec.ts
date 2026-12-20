import { test, expect } from './fixtures';
import { ROUTES, collectErrors, openRoute } from './helpers';

test.describe('routes and shell', () => {
  test('every route renders a real page heading without console or page errors', async ({ page }) => {
    const errors = collectErrors(page);
    for (const route of ROUTES) {
      await openRoute(page, route.path);
      await page.waitForLoadState('networkidle');
      const heading = (await page.locator('h1').first().innerText()).trim();
      expect(heading.length, `heading on ${route.path}`).toBeGreaterThan(2);
      const mainText = await page.locator('main').innerText();
      expect(mainText.length, `content length on ${route.path}`).toBeGreaterThan(200);
    }
    expect(errors).toEqual([]);
  });

  test('unknown routes show a helpful not-found page with working links', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('/#/this-route-does-not-exist');
    const h1 = page.locator('h1').first();
    await expect(h1).toBeVisible();
    await expect(h1).toContainText(/could not be found/i);
    // Recovery link returns to a real page.
    await page.locator('main a[href="#/"]').first().click();
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page).toHaveURL(/#\/$/);
    expect(errors).toEqual([]);
  });

  test('legacy /evidence-engine address redirects to /evidence', async ({ page }) => {
    await page.goto('/#/evidence-engine');
    await expect(page).toHaveURL(/#\/evidence/);
    await expect(page.getByTestId('evidence-result')).toBeVisible({ timeout: 20_000 });
  });

  test('skip link moves focus to main content without breaking the route', async ({ page }) => {
    await openRoute(page, '/');
    await page.keyboard.press('Tab');
    const focused = page.locator(':focus');
    await expect(focused).toContainText(/Skip to main content/i);
    await page.keyboard.press('Enter');
    await expect(page.locator('#main-content')).toBeFocused();
    await expect(page).toHaveURL(/#\/$/);
    await expect(page.locator('h1').first()).toBeVisible();
  });

  test('landing top bar and workspace rail expose all main sections', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'sidebar is desktop-only; mobile uses the menu button');
    await openRoute(page, '/');
    // Landing uses a horizontal top bar: Explore, Climate, Space, Investigations, Resources.
    const landingNav = page.getByRole('navigation', { name: /Landing navigation/i });
    await expect(landingNav.getByRole('button', { name: /Explore/i })).toBeVisible();
    for (const name of [/Climate/i, /Space/i, /Investigations/i]) {
      await expect(landingNav.getByRole('link', { name }).first()).toBeVisible();
    }
    await expect(landingNav.getByRole('button', { name: /Resources/i })).toBeVisible();

    // Enter the workspace; the rail starts collapsed on laptop-width viewports.
    await page.getByRole('link', { name: /Enter Workspace/i }).click();
    await expect(page).toHaveURL(/#\/dashboard/);
    const rail = page.getByRole('complementary', { name: /Workspace sidebar/i });
    const toggle = page.getByTestId('rail-toggle');
    await expect(toggle).toBeVisible();
    if ((await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click();
    for (const name of [/Dashboard/i, /Climate Lab/i, /Space Lab/i, /Evidence Engine/i, /Compare Studio/i, /My Investigations/i, /Datasets/i, /Sources/i, /Missions/i, /Learn/i, /Settings/i, /About/i]) {
      await expect(rail.getByRole('link', { name }).first()).toBeVisible();
    }
    // Collapsing the rail keeps links reachable by accessible name.
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await rail.getByRole('link', { name: /Climate Lab/i }).first().click();
    await expect(page).toHaveURL(/#\/climate/);
    await expect(page.locator('h1').first()).toContainText(/Climate Lab/i);
  });

  test('data status chip reports the bundled snapshots as ready', async ({ page }, testInfo) => {
    await openRoute(page, '/dashboard');
    if (testInfo.project.name === 'mobile-chromium') {
      // On small screens the status chip lives in the navigation drawer.
      await page.getByRole('button', { name: /Open menu|menu/i }).first().click();
    }
    // The drawer and the (hidden) desktop sidebar both render the chip; pick the visible one.
    const chip = page.getByTestId('data-status-chip').filter({ visible: true });
    await expect(chip).toHaveCount(1);
    await expect(chip).toContainText(/bundled data loaded|offline · bundled data ready/i);
  });
});
