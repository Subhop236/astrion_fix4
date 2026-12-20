import { expect, type Page } from '@playwright/test';

/** Every route that must render a real page (no placeholders). */
export const ROUTES: { path: string; expectText?: RegExp }[] = [
  { path: '/' },
  { path: '/dashboard' },
  { path: '/climate' },
  { path: '/space' },
  { path: '/evidence' },
  { path: '/datasets' },
  { path: '/sources' },
  { path: '/missions' },
  { path: '/compare' },
  { path: '/compare?tab=periods' },
  { path: '/compare?tab=planets' },
  { path: '/investigations' },
  { path: '/learn' },
  { path: '/settings' },
  { path: '/about' },
];

/** Attach console-error and page-error collectors to a page. */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  return errors;
}

/** Navigate via hash route and wait until the page heading is visible. */
export async function openRoute(page: Page, path: string): Promise<void> {
  await page.goto(`/#${path}`);
  await expect(page.locator('h1').first()).toBeVisible();
}

/** Wait for the Evidence Engine result for a guided question to finish computing. */
export async function runGuided(page: Page, id: string): Promise<void> {
  await page.goto(`/#/evidence?q=${id}`);
  await expect(page.getByTestId('evidence-result')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('conclusion-statement')).not.toBeEmpty();
}
