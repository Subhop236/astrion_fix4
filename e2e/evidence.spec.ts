import { test, expect } from './fixtures';
import { collectErrors, openRoute, runGuided } from './helpers';

const QUESTIONS: { id: string; classification: string; expectText: RegExp }[] = [
  { id: 'climate-temperature-trend', classification: 'supported', expectText: /\+0\.31/ },
  { id: 'climate-rainfall-compare', classification: 'supported', expectText: /1,338\.1/ },
  { id: 'climate-baseline-anomaly', classification: 'supported', expectText: /\+0\.46/ },
  { id: 'space-earth-sized', classification: 'not_supported', expectText: /764/ },
  { id: 'space-trappist-differences', classification: 'supported', expectText: /TRAPPIST-1/ },
  { id: 'space-shorter-period', classification: 'supported', expectText: /Proxima Cen b/ },
];

test.describe('Guided Evidence Engine', () => {
  test('runs all six guided questions with computed findings, evidence, limitations and citations', async ({ page }) => {
    const errors = collectErrors(page);
    for (const q of QUESTIONS) {
      await runGuided(page, q.id);
      const result = page.getByTestId('evidence-result');
      await expect(page.getByTestId('guided-question-' + q.id)).toHaveAttribute('aria-pressed', 'true');
      // Conclusion carries the documented classification label.
      await expect(page.getByTestId('conclusion-banner').locator(`[data-classification="${q.classification}"]`)).toBeVisible();
      // Computed finding from real data is rendered.
      await expect(result).toContainText(q.expectText, { timeout: 10_000 });
      // Required explanation sections are present in every result.
      await expect(result).toContainText(/Missing information/i);
      await expect(result).toContainText(/Limitations/i);
      await expect(result).toContainText(/Sources/i);
      await expect(page.getByTestId('explanation-text')).not.toBeEmpty();
      // Evidence table rows exist and the chart is rendered.
      await expect(result.locator('table tbody tr').first()).toBeVisible();
      await expect(result.locator('svg.recharts-surface').first()).toBeVisible();
      // Previous/next navigation controls exist.
      await expect(page.getByTestId('next-question')).toBeVisible();
    }
    expect(errors).toEqual([]);
  });

  test('default guided demo opens on the temperature trend and changing the city updates the result', async ({ page }) => {
    await runGuided(page, 'climate-temperature-trend');
    await expect(page.getByTestId('result-question')).toContainText(/Jamshedpur/i);
    await page.goto('/#/evidence?q=climate-temperature-trend&city=delhi');
    await expect(page.getByTestId('evidence-result')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('result-question')).toContainText(/Delhi/i);
    await expect(page.getByTestId('result-question')).not.toContainText(/Jamshedpur/i);
  });

  test('changing the explanation level rewrites the explanation and persists across reload', async ({ page }) => {
    await runGuided(page, 'climate-temperature-trend');
    const explanation = page.getByTestId('explanation-text');
    const studentText = await explanation.innerText();
    const levelGroup = page.getByRole('group', { name: 'Explanation level' });
    await levelGroup.getByRole('button', { name: 'Advanced' }).click();
    await expect(levelGroup.getByRole('button', { name: 'Advanced' })).toHaveAttribute('aria-pressed', 'true');
    await expect(explanation).not.toHaveText(studentText);
    const advancedText = await explanation.innerText();
    expect(advancedText).not.toBe(studentText);
    // Classification does not change with wording.
    await expect(page.getByTestId('conclusion-banner').locator('[data-classification="supported"]')).toBeVisible();

    await levelGroup.getByRole('button', { name: 'Beginner' }).click();
    const beginnerText = await explanation.innerText();
    expect(beginnerText).not.toBe(advancedText);
    expect(beginnerText).not.toBe(studentText);

    // Reload keeps the selected level (stored locally).
    await page.reload();
    await expect(page.getByTestId('evidence-result')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('group', { name: 'Explanation level' }).getByRole('button', { name: 'Beginner' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('keyword matcher routes supported questions and honestly refuses everything else', async ({ page }) => {
    await runGuided(page, 'climate-temperature-trend');
    const input = page.locator('#ask-input');
    const submit = page.getByRole('button', { name: /Match to a guided question/i });

    await input.fill('Who will win the cricket match tomorrow?');
    await submit.click();
    await expect(page.getByTestId('ask-message')).toContainText(/Not supported/i);
    await expect(page.getByTestId('ask-message')).toContainText(/will not guess/i);
    await expect(page).toHaveURL(/q=climate-temperature-trend/);

    await input.fill('Which city gets more rainfall?');
    await submit.click();
    await expect(page.getByTestId('ask-message')).toContainText(/Keyword match/i);
    await expect(page).toHaveURL(/q=climate-rainfall-compare/);
    await expect(page.getByTestId('result-question')).toContainText(/rainfall/i);
    await expect(page.getByTestId('guided-question-climate-rainfall-compare')).toHaveAttribute('aria-pressed', 'true');
  });

  test('saves an investigation, then renames, annotates, exports, reopens and deletes it', async ({ page }) => {
    const errors = collectErrors(page);
    await runGuided(page, 'space-earth-sized');
    await page.getByTestId('save-investigation').click();
    await expect(page.getByTestId('save-confirmation')).toBeVisible();
    await expect(page.getByTestId('save-investigation')).toContainText(/Saved/i);

    // Open My Investigations from the confirmation link.
    await page.getByTestId('save-confirmation').getByRole('link').click();
    await expect(page).toHaveURL(/#\/investigations/);
    await expect(page.getByTestId('saved-count')).toContainText('1 of 1 saved reports');
    const savedItem = page.locator('[data-testid^="saved-item-"]').first();
    await expect(savedItem).toBeVisible();
    await expect(savedItem).toContainText(/Not supported/i);
    if (!(await page.getByTestId('investigation-detail').isVisible().catch(() => false))) {
      await savedItem.click();
    }
    await expect(page.getByTestId('investigation-detail')).toBeVisible();
    await expect(page.getByTestId('detail-title')).toContainText(/Earth-sized/i);

    // Rename.
    await page.getByTestId('rename-report').click();
    const renameInput = page.locator('#rename-title');
    await renameInput.fill('My Earth-sized report');
    await page.getByTestId('save-rename').click();
    await expect(page.getByTestId('detail-title')).toContainText('My Earth-sized report');
    await expect(savedItem).toContainText('My Earth-sized report');

    // Notes.
    const notes = page.getByTestId('investigation-notes');
    await expect(page.getByTestId('save-notes')).toBeDisabled();
    await notes.fill('Size alone does not tell us about atmosphere or surface conditions.');
    await page.getByTestId('save-notes').click();
    await expect(page.getByTestId('notes-saved')).toBeVisible();

    // Export one and export all (both produce JSON downloads with real content).
    const oneDownloadPromise = page.waitForEvent('download');
    await page.getByTestId('export-investigation').click();
    const oneDownload = await oneDownloadPromise;
    expect(oneDownload.suggestedFilename()).toMatch(/\.json$/);
    const allDownloadPromise = page.waitForEvent('download');
    await page.getByTestId('export-all-investigations').click();
    const allDownload = await allDownloadPromise;
    expect(allDownload.suggestedFilename()).toMatch(/\.json$/);

    // Print hook is called (browser print dialog is stubbed in headless).
    await page.evaluate(() => {
      (window as unknown as { __printCalls: number }).__printCalls = 0;
      window.print = () => {
        (window as unknown as { __printCalls: number }).__printCalls += 1;
      };
    });
    await page.getByRole('button', { name: /^Print$/i }).click();
    expect(await page.evaluate(() => (window as unknown as { __printCalls: number }).__printCalls)).toBe(1);

    // Reopen restores the same guided question and classification.
    await page.getByTestId('reopen-investigation').click();
    await expect(page).toHaveURL(/#\/evidence\?q=space-earth-sized/);
    await expect(page.getByTestId('evidence-result')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('conclusion-banner').locator('[data-classification="not_supported"]')).toBeVisible();

    // Saved item, rename and notes survive a reload.
    await page.goto('/#/investigations');
    await expect(page.getByTestId('detail-title')).toContainText('My Earth-sized report');
    await expect(page.getByTestId('investigation-notes')).toHaveValue('Size alone does not tell us about atmosphere or surface conditions.');

    // Delete with confirmation modal.
    await page.getByTestId('delete-investigation').click();
    await page.getByTestId('confirm-delete').click();
    await expect(page.getByText('No saved investigations yet')).toBeVisible();
    await page.goto('/#/investigations');
    await expect(page.getByText('No saved investigations yet')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('read-aloud uses Web Speech, follows the language and stops on demand or unmount', async ({ page }) => {
    await page.addInitScript(() => {
      class FakeUtterance {
        text: string;
        lang = '';
        rate = 1;
        onend: (() => void) | null = null;
        onerror: (() => void) | null = null;
        constructor(text: string) {
          this.text = text;
        }
      }
      const state = {
        utterances: [] as { text: string; lang: string; rate: number }[],
        cancels: 0,
      };
      const synth = {
        speak(u: FakeUtterance) {
          state.utterances.push({ text: u.text, lang: u.lang, rate: u.rate });
        },
        cancel() {
          state.cancels += 1;
        },
        getVoices() {
          return [];
        },
        addEventListener() {},
        removeEventListener() {},
      };
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: FakeUtterance });
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synth });
      (window as unknown as { __speech: typeof state }).__speech = state;
    });

    await runGuided(page, 'climate-temperature-trend');
    const button = page.getByTestId('read-aloud');
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    await expect(button).toContainText(/Read aloud/i);
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(button).toContainText(/Stop/i);

    const speech = () =>
      page.evaluate(
        () =>
          (window as unknown as {
            __speech: { utterances: { text: string; lang: string; rate: number }[]; cancels: number };
          }).__speech,
      );
    const afterFirst = await speech();
    expect(afterFirst.utterances).toHaveLength(1);
    expect(afterFirst.utterances[0].lang).toBe('en-IN');
    expect(afterFirst.utterances[0].text).toContain('Jamshedpur');
    expect(afterFirst.utterances[0].text).toContain('Supported by the selected evidence');
    expect(afterFirst.utterances[0].text).toContain('95%');

    // Second click stops reading.
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    const afterStop = await speech();
    expect(afterStop.cancels).toBeGreaterThanOrEqual(2);

    // Switching the app language cancels speech; the next read uses Hindi (hi-IN).
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: /Switch language to Hindi/i }).click();
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    const afterHindi = await speech();
    const latest = afterHindi.utterances[afterHindi.utterances.length - 1];
    expect(latest.lang).toBe('hi-IN');
    expect(latest.text).toContain('जमशेदपुर');

    // Leaving the page cancels the utterance on unmount.
    const cancelsBeforeNav = afterHindi.cancels;
    await page.goto('/#/dashboard');
    await expect(page.locator('h1').first()).toBeVisible();
    const afterNav = await speech();
    expect(afterNav.cancels).toBeGreaterThan(cancelsBeforeNav);
  });

  test('read-aloud is disabled gracefully when the browser has no speech synthesis', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: undefined });
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: undefined });
    });
    await runGuided(page, 'climate-temperature-trend');
    const button = page.getByTestId('read-aloud');
    await expect(button).toBeVisible();
    await expect(button).toBeDisabled();
    await expect(button).toHaveAttribute('aria-label', /not available in this browser/i);
  });

  test('clear-all asks for confirmation and can be cancelled', async ({ page }) => {
    // Save two reports quickly.
    for (const id of ['climate-temperature-trend', 'space-trappist-differences']) {
      await runGuided(page, id);
      await page.getByTestId('save-investigation').click();
      await expect(page.getByTestId('save-confirmation')).toBeVisible();
    }
    await openRoute(page, '/investigations');
    await expect(page.getByTestId('saved-count')).toContainText('2 of 2 saved reports');
    await page.getByRole('button', { name: /Clear all/i }).click();
    // Cancelling keeps both reports.
    await page.getByRole('button', { name: /Cancel/i }).last().click();
    await expect(page.getByTestId('saved-count')).toContainText('2 of 2 saved reports');
    await page.getByRole('button', { name: /Clear all/i }).click();
    await page.getByTestId('confirm-clear-all').click();
    await expect(page.getByText('No saved investigations yet')).toBeVisible();
    await expect(page.getByTestId('saved-count')).toHaveCount(0);
  });
});
