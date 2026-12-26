import { test, expect, type Page } from '@playwright/test';

/**
 * Aimatey planet (#/aimatey): the real Bridge, Router, frontend adapters and middleware from npm over three in-page mock
 * backends. One of them fails at random, so the tests ask only for what holds whichever backend answers.
 */

function watch(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  return errors;
}
const mine = (errors: string[]) => errors.filter((e) => !/favicon|manifest|apple-touch|downloadable font|esm\.sh|Failed to load resource|WebSocket/i.test(e));

for (const stream of [false, true]) {
  test(`every wire format gets an answer with all middleware on (${stream ? 'stream' : 'chat'})`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watch(page);
    await page.goto('./#/aimatey');
    const send = page.locator('[data-el="send"]');
    await expect(send).toBeVisible({ timeout: 20_000 });
    for (const key of ['mwSystem', 'mwLogging', 'mwRetry', 'mwCaching', 'mwCost']) await page.locator(`[data-mwtoggle="${key}"]`).check();
    await page.locator('input[data-k="stream"]').setChecked(stream);
    for (const format of ['openai', 'anthropic', 'gemini', 'ollama', 'mistral', 'generic']) {
      await page.locator('select[data-k="format"]').selectOption(format);
      await page.locator('[data-el="input"]').fill(`hello ${format}`);
      await send.click();
      await expect(page.locator('[data-el="wire-raw"]')).toContainText(`hello ${format}`, { timeout: 20_000 });
      await expect(send).toBeEnabled({ timeout: 20_000 });
      const last = page.locator('[data-el="transcript"] .am-msg').last();
      await expect(last).toHaveClass(/assistant/);
      await expect(last).not.toHaveClass(/err/);
      await expect(last).not.toContainText('(empty response)');
    }
    expect(mine(errors), mine(errors).join('\n')).toEqual([]);
  });
}
