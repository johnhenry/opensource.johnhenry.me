import { test, expect, type Page } from '@playwright/test';

/**
 * jth Stack Machine planet (#/jth): the presets and the sandbox policy check. Runs use "run on main thread" (?legacy=true)
 * so nothing here depends on the CDN the sandbox worker loads jth from.
 */
test.use({ serviceWorkers: 'block' });

async function open(page: Page, query = 'legacy=true') {
  await page.goto('about:blank');
  await page.goto(`./#/jth?${query}`);
  await expect(page.locator('.pg-jth')).toBeVisible();
}
const PRESETS: Array<[string, RegExp]> = [
  ['errors', /true\s+5\s+false/],
  ['stats', /15\s+5\s+2\s+7/],
  ['dynamic', /13\s+-17\s+2\s+16/],
  ['unfold', /63[\s\S]*10 6/],
];

test('each added preset runs and prints its results', async ({ page }) => {
  await open(page);
  for (const [id, output] of PRESETS) {
    await page.locator(`.pg-jth .preset[data-id="${id}"]`).click();
    await expect(page.locator('.pg-jth .console'), id).toHaveText(output);
    await expect(page.locator('.pg-jth .console .rerr'), id).toHaveCount(0);
  }
});

test('the sandbox policy allows the program’s own words and rejects ::name', async ({ page }) => {
  await open(page, 'legacy=true&sandbox=restricted');
  const src = page.locator('.pg-jth textarea').first();
  const report = page.locator('.pg-jth .sandbox-report');

  await src.fill('#[ dup * ] :sq; 3 sq;');
  await expect(report).toContainText('clear');
  await src.fill('#[ later ] :first; #[ 1 ] :later; first;');
  await expect(report).toContainText('clear');
  await src.fill('1 ::x;');
  await expect(report).toContainText('OP_NOT_ALLOWED ::x');
  await src.fill('1 peek; #[ drop ] :peek;');
  await expect(report).toContainText('OP_NOT_ALLOWED peek');
});

test('on the main thread a runaway loop ends at the timeout', async ({ page }) => {
  await open(page, 'legacy=true&timeout=300&preset=runaway');
  await expect(page.locator('.pg-jth .console')).toContainText('timed out after 300ms');
});
