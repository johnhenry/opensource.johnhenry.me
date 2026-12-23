import { test, expect } from '@playwright/test';

/** Math Grapher (#/grapher): the resource-guard buttons. */

test('each guard trips its DEFAULT_LIMITS entry', async ({ page }) => {
  await page.goto('./#/grapher');
  const out = page.locator('.gc-guard-out');
  await page.getByRole('button', { name: 'one cell too many' }).click();
  await expect(out).toContainText('cell limit reached (512)', { timeout: 30_000 });
  await page.getByRole('button', { name: 'oversized value' }).click();
  await expect(out).toContainText('262144-byte payload limit');
  await page.getByRole('button', { name: 'one session too many' }).click();
  await expect(out).toContainText('session limit reached (16)');
});
