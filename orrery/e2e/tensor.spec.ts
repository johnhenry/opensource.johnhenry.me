import { test, expect } from '@playwright/test';

/** Tensor planet (#/tensor): the attention heat-map. */

test('attention weights: rows sum to 1 and the causal mask hides later tokens', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./#/tensor');
  await page.getByRole('tab', { name: /Attention/ }).click();
  const rows = page.locator('table.attn tr');
  await expect(rows).toHaveCount(7); // header + 6 tokens
  const first = (await rows.nth(1).locator('td').allTextContents()).map(Number);
  expect(first).toEqual([1, 0, 0, 0, 0, 0]);
  await page.locator('[data-causal]').uncheck();
  const open = (await rows.nth(1).locator('td').allTextContents()).map(Number);
  expect(open.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 1);
  expect(open[1]).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
