import { test, expect } from '@playwright/test';

/** Agent Query (#/mcpq) against the real math server: `@johnhenry/math-plus-mcp`, bundled for the browser. */
test('the real math server loads in the page and answers', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./#/mcpq');
  await page.locator('.mq-tab[data-kind="math"]').click();

  await expect(page.locator('.mq-tool option')).toHaveCount(16);
  await expect(page.locator('.mq-out')).not.toContainText('failed to load');

  // Every tool has a seed example, and every example gives a result
  const names = await page.locator('.mq-tool option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value));
  for (const name of names) {
    await page.locator('.mq-tool').selectOption(name);
    if (name === 'tensor_pipeline') continue; // waits for an approval under the default policy
    await page.locator('.mq-call').click();
    await expect(page.locator('.mq-out'), name).toHaveClass(/\bok\b/);
  }
  await page.locator('.mq-tool').selectOption('symbolic_solve');
  await page.locator('.mq-call').click();
  await expect(page.locator('.mq-out')).toContainText('-2');
  expect(errors).toEqual([]);
});
