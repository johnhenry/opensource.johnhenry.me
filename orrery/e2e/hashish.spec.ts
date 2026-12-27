import { test, expect, type Page } from '@playwright/test';

/** Hashish planet (#/hashish): two tabs share one index in IndexedDB, and each tells the other over the cross-tab bus when it has changed. */
test('cross-tab: a document added in either tab appears in the other one', async ({ context }) => {
  const open = async () => {
    const page = await context.newPage();
    await page.goto('./#/hashish?lat=0');
    await expect(page.locator('#stat-count')).not.toHaveText('0', { timeout: 30_000 });
    return page;
  };
  const status = (page: Page) => page.locator('#storage-status');
  const count = async (page: Page) => Number(await page.locator('#stat-count').innerText());

  const a = await open();
  await a.locator('input[name="hh-storage"][value="shared"]').check();
  await expect(status(a)).toHaveText('connected — this tab is the first writer');
  const n = await count(a);

  const b = await open();
  await b.locator('input[name="hh-storage"][value="shared"]').check();
  await expect(status(b)).toContainText(`loaded ${n} documents`);

  await a.locator('#btn-add').click();
  await expect(status(b)).toContainText(`synced ${n + 1} documents`);
  await expect(b.locator('.corpus-item')).toHaveCount(n + 1);

  await b.locator('#btn-add').click();
  await expect(status(a)).toContainText(`synced ${n + 2} documents`);
  await expect(a.locator('.corpus-item')).toHaveCount(n + 2);
});
