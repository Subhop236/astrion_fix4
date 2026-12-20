import { test, expect } from './fixtures';
import { ROUTES, openRoute } from './helpers';

test.describe('Responsive layout', () => {
  test('no page scrolls horizontally at the current viewport', async ({ page }) => {
    for (const route of ROUTES) {
      await openRoute(page, route.path);
      await page.waitForLoadState('networkidle');
      // Let charts and tables settle.
      await page.waitForTimeout(350);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `horizontal overflow on ${route.path} (${test.info().project.name})`).toBeLessThanOrEqual(1);
    }
  });

  test('mobile navigation menu opens and reaches the main sections', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile-chromium', 'mobile menu is only shown on small screens');
    await openRoute(page, '/');
    const menuButton = page.getByRole('button', { name: /Open menu|menu/i }).first();
    await expect(menuButton).toBeVisible();
    await menuButton.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('link', { name: /Climate Lab/i }).first().click();
    await expect(page).toHaveURL(/#\/climate/);
    await expect(page.locator('h1').first()).toContainText(/Climate Lab/i);
    await expect(dialog).toHaveCount(0);
  });

  test('chart and table regions stay inside the viewport on mobile', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile-chromium', 'mobile-only check');
    await openRoute(page, '/evidence?q=climate-rainfall-compare');
    await expect(page.getByTestId('evidence-result')).toBeVisible({ timeout: 20_000 });
    const widths = await page.evaluate(() => Array.from(document.querySelectorAll('main svg.recharts-surface')).map((el) => Math.round(el.getBoundingClientRect().right)));
    const viewport = page.viewportSize()!.width;
    for (const right of widths) expect(right).toBeLessThanOrEqual(viewport + 1);
  });
});
