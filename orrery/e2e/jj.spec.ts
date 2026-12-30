import { test, expect, type Page } from '@playwright/test';

/** Jujutsu Timeline: both tours, and what abandon and undo do to the changes above and to bookmarks. */
test.use({ serviceWorkers: 'block' });

async function open(page: Page, scenario = 'stack') {
  await page.goto(`./#/jj?s=${scenario}`);
  await expect(page.locator('#host:not(.loading) .pg-jj')).toBeVisible({ timeout: 30_000 });
  await idle(page);
}
/** Commands run one after the other; the planet is done when none is left and nothing went wrong. */
async function idle(page: Page) {
  await expect(page.locator('.pg-jj .jj-last code')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.pg-jj.busy')).toHaveCount(0, { timeout: 30_000 });
  await expect(page.locator('.jj-err')).toBeHidden();
}
async function step(page: Page, title: string) {
  await expect(page.locator('.jj-tour-title')).toContainText(title);
  await page.locator('.jj-next').click();
  await idle(page);
}
const cards = (page: Page) => page.locator('.jj-graph g.card');
const card = (page: Page, text: string) => cards(page).filter({ hasText: text });
const files = (page: Page) => page.locator('.jj-tabs .tab');
const last = (page: Page) => page.locator('.jj-last');

test('the stack tour runs, and the rewind lands where the planet was', async ({ page }) => {
  await open(page);
  await expect(cards(page)).toHaveCount(4);
  await step(page, 'Reword an old change');
  await expect(card(page, 'docs: project readme')).toHaveCount(1);
  await step(page, 'Go back and fix a typo');
  await expect(cards(page)).toHaveCount(4); // the unnamed tip has work in it, so it stays
  await expect(page.locator('.jj-editor')).toHaveValue(/Hello, /);
  await step(page, 'Return to the tip');
  await expect(files(page)).toHaveText(['README.md', 'hello.js', 'style.css']);
  await files(page).filter({ hasText: 'hello.js' }).click();
  await expect(page.locator('.jj-editor')).toHaveValue(/Hello, /); // the fix reached the changes above
  await step(page, 'Squash the tip into its parent');
  await step(page, 'Rewind everything');
  await expect(last(page)).toContainText('checked against what the planet saw then');
  await expect(card(page, 'scaffold: readme')).toHaveCount(1);
  await expect(cards(page)).toHaveCount(4);
});

test('the conflict tour records, resolves and rewinds, and can go forward to the resolution', async ({ page }) => {
  await open(page, 'conflict');
  await step(page, 'Two divergent edits');
  await expect(page.locator('.jj-conflict')).toBeVisible();
  await expect(page.locator('.jj-editor')).toHaveValue(/<<<<<<<[^]*crimson[^]*=======[^]*seagreen[^]*>>>>>>>/);
  await step(page, 'Resolve whenever you like');
  await expect(page.locator('.jj-conflict')).toBeHidden();
  await expect(page.locator('.jj-editor')).toHaveValue(/goldenrod/);
  await step(page, 'Rewind past the conflict');
  await expect(last(page)).toContainText('checked against what the planet saw then');
  const resolved = page.locator('.jj-ops li').filter({ hasText: /resolve/ }).first();
  await resolved.click();
  await resolved.locator('[data-travel]').click();
  await expect(last(page)).toContainText('resolve');
  await idle(page);
  await expect(last(page)).toContainText('checked against what the planet saw then');
  await expect(page.locator('.jj-editor')).toHaveValue(/goldenrod/);
  await expect(page.locator('.jj-conflict')).toBeHidden();
});

test('abandon takes the work out of the changes above, and undo brings it back', async ({ page }) => {
  await open(page);
  await card(page, 'feat: greeting').click();
  await page.locator('[data-a="abandon"]').click();
  await expect(card(page, 'feat: greeting')).toHaveCount(0);
  await idle(page);
  await expect(files(page)).toHaveText(['README.md', 'style.css']);
  await page.locator('[data-a="undo"]').click();
  await expect(card(page, 'feat: greeting')).toHaveCount(1);
  await idle(page);
  await expect(files(page)).toHaveText(['README.md', 'hello.js', 'style.css']);
});

test('undo takes a bookmark back, and one undo is enough after abandoning @', async ({ page }) => {
  await open(page);
  await page.locator('[data-a="bookmark"]').click();
  await page.locator('.jj-ref input').fill('release');
  await page.locator('.jj-ref button[type="submit"]').click();
  await expect(card(page, 'release')).toHaveCount(1);
  await idle(page);
  await page.locator('[data-a="undo"]').click();
  await expect(card(page, 'release')).toHaveCount(0);
  await idle(page);
  const at = await page.locator('.jj-wc').textContent();
  await page.locator('[data-a="abandon"]').click();
  await expect(page.locator('.jj-wc')).not.toHaveText(at!);
  await idle(page);
  await page.locator('[data-a="undo"]').click();
  await expect(page.locator('.jj-wc')).toHaveText(at!);
  await idle(page);
  await expect(page.locator('.jj-graph g.card.abandoned')).toHaveCount(0);
  await expect(cards(page)).toHaveCount(4);
});
