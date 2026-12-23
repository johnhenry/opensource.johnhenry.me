import { test, expect, type Page } from '@playwright/test';

/**
 * Objectify Bench (#/objectify), in its in-page emulation: the zero-input default, expiry and gc, the command panel,
 * and a class that arrives in a link, which must not be evaluated until "parse & reflect".
 */
test.use({ serviceWorkers: 'block' });

async function open(page: Page, query: Record<string, string> = {}) {
  // Without the companion, whether or not one is running.
  await page.route(/:777\d\//, (route) => route.abort());
  const q = new URLSearchParams(query).toString();
  await page.goto(`./#/objectify${q ? `?${q}` : ''}`);
  await expect(page.locator('.pg-objectify')).toBeVisible();
}
async function run(page: Page, line: string) {
  await page.locator('#ob-input').fill(line);
  await page.locator('#ob-input').press('Enter');
}
const last = (page: Page) => page.locator('#ob-scrollback .ob-line').last();

test('the default object, expiry, gc and the equivalents panel', async ({ page }) => {
  await open(page);
  await expect(page.locator('.ob-inst-row')).toHaveCount(1);
  await expect(page.locator('.ob-inst-row')).toContainText('v3');
  await expect(page.locator('.ob-state')).toContainText('ship it');

  await run(page, 'create "temp" --expire=1s');
  await expect(page.locator('.ob-expired')).toHaveCount(1);
  await run(page, 'list');
  await expect(last(page)).not.toContainText('temp');
  await run(page, 'gc');
  await expect(last(page)).toContainText('"deleted": 1');
  await expect(page.locator('.ob-inst-row')).toHaveCount(1);
  await expect(page.locator('#ob-equiv')).toContainText('store.gc()');

  await page.locator('[data-act="checkpoint"]').click();
  await expect(page.locator('[data-act="rollback"]')).toHaveText('roll back to checkpoint v3');
  await page.locator('[data-act="rows"]').click();
  await expect(page.locator('.ob-rows').last()).toContainText('"method":"create"');
});

test('a class in the link waits for "parse & reflect"', async ({ page }) => {
  const source = 'class Linked { constructor() { globalThis.__linked = 1; } ping() { return 1; } }';
  await open(page, { source });
  await expect(page.locator('#ob-source')).toHaveValue(source);
  await expect(page.locator('.link-code-notice')).toBeVisible();
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => (globalThis as Record<string, unknown>).__linked)).toBeUndefined();

  await page.locator('#ob-parse').click();
  await expect(page.locator('#ob-parse-stat')).toContainText('"Linked"');
  await expect(page.locator('.link-code-notice')).toHaveCount(0);
});

test('a preset from the link seeds its own calls', async ({ page }) => {
  await open(page, { preset: 'AgentMemory' });
  await expect(page.locator('.ob-inst-row')).toContainText('v3');
  await expect(page.locator('.ob-state')).toContainText('deploys happen on Fridays');
  await expect(page.locator('#ob-scrollback .ob-err')).toHaveCount(0);
});
