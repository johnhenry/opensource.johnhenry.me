import { test, expect, type Page } from '@playwright/test';

/**
 * Constraint Loom planet (#/constrain), end to end, on a production build: real Constrain recipes on a real layout.
 */

const PLANET = '#/constrain';

function watch(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  return errors;
}
/** Not counted: the favicon, web fonts, and the home page's probe for the optional Node companion. */
const mine = (errors: string[]) => errors.filter((e) => !/favicon|fonts\.g|ERR_FAILED|net::|Failed to load resource|orrery\.json|Not allowed to request resource/i.test(e));

async function open(page: Page, hash = PLANET) {
  await page.goto('about:blank');
  await page.goto(`./${hash}`);
  await expect(page.locator('.pg-constrain')).toBeVisible();
  await expect(page.locator('.cl-obj')).toHaveCount(4);
}
const obj = (page: Page, name: string) => page.locator(`.cl-obj[data-name="${name}"]`);
const box = async (page: Page, name: string) => {
  const b = await obj(page, name).locator('.cl-box').boundingBox();
  if (!b) throw new Error(`no box for ${name}`);
  return b;
};
const committed = (page: Page, field: string) => page.locator(`.cl-res[data-which="committed"] [data-field="${field}"]`);
const live = (page: Page, field: string) => page.locator(`.cl-res[data-which="live"] [data-field="${field}"]`);

test('the default layout renders with its rules and no errors', async ({ page }) => {
  const errors = watch(page);
  await open(page);
  await expect(page.locator('.cl-rulelist li[data-n]')).toHaveCount(4);
  await expect(page.locator('.cl-glyphs .g')).not.toHaveCount(0);
  await expect(page.locator('.cl-values')).toContainText('caption.top − photo.bottom 16');
  expect(mine(errors)).toEqual([]);
});

test('dragging simulates live, then commits one undoable step; the caption follows the photo', async ({ page }) => {
  await open(page);
  const before = await box(page, 'caption');
  const photo = await box(page, 'photo');
  const cx = photo.x + photo.width / 2, cy = photo.y + photo.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 60, cy + 40, { steps: 5 });
  // mid-drag: simulate() has answered, nothing is committed yet
  await expect(live(page, 'ok')).toHaveText('true');
  await expect(live(page, 'outcome')).toHaveText(/applied|adjusted/);
  await expect(page.locator('.cl-steps li')).toContainText(['No steps yet.']);
  await page.mouse.up();
  await expect(committed(page, 'ok')).toHaveText('true');
  await expect(page.locator('.cl-steps li').first()).toHaveText(/Move photo/);
  const after = await box(page, 'caption');
  expect(after.x).toBeGreaterThan(before.x + 20);
  expect(after.y).toBeGreaterThan(before.y + 15);
  await expect(page.locator('.cl-values')).toContainText('caption.top − photo.bottom 16');
  // undo puts it back
  await page.locator('[data-act="undo"]').click();
  const undone = await box(page, 'caption');
  expect(Math.abs(undone.x - before.x)).toBeLessThan(1);
  expect(Math.abs(undone.y - before.y)).toBeLessThan(1);
  await page.locator('[data-act="redo"]').click();
  const redone = await box(page, 'caption');
  expect(Math.abs(redone.x - after.x)).toBeLessThan(1);
});

test('a recipe added from the palette shows its guide and the adjusted outcome', async ({ page }) => {
  await open(page);
  await page.locator('[data-f="k"]').selectOption('align');
  // default members are note + badge, edge right
  await expect(page.locator('.cl-preview')).toContainText('simulate:');
  await page.locator('[data-act="add"]').click();
  await expect(page.locator('.cl-rulelist li[data-n]')).toHaveCount(5);
  await expect(committed(page, 'ok')).toHaveText('true');
  await expect(page.locator('.cl-glyphs .g.align')).toHaveCount(1);
  const a = await box(page, 'note'), b = await box(page, 'badge');
  expect(Math.abs(a.x + a.width - (b.x + b.width))).toBeLessThan(1.5);
});

test('an impossible rule is rejected with the shared contract, explained, and repaired', async ({ page }) => {
  await open(page);
  const rulesBefore = await page.locator('.cl-rulelist li[data-n]').count();
  await page.locator('[data-act="clash"]').click();
  await expect(committed(page, 'ok')).toHaveText('false');
  await expect(committed(page, 'outcome')).toHaveText('rejected');
  await expect(committed(page, 'reason')).toHaveText('infeasible');
  await expect(committed(page, 'category')).toHaveText('conflict');
  await expect(page.locator('.cl-rulelist li[data-n]')).toHaveCount(rulesBefore);
  await expect(page.locator('.cl-confl li').first()).toBeVisible();
  await expect(page.locator('.cl-confl')).toContainText('aspectRatio photo');
  const repair = page.locator('.cl-repairs [data-act="repair"]').first();
  await expect(repair).toBeEnabled();
  await repair.click();
  await expect(committed(page, 'ok')).toHaveText('true');
  await expect(page.locator('.cl-rulelist li[data-n]')).toHaveCount(rulesBefore + 1);
  await expect(page.locator('.cl-bad')).toHaveCount(0);
  // one undo takes the whole repair back
  await page.locator('[data-act="undo"]').click();
  await expect(page.locator('.cl-rulelist li[data-n]')).toHaveCount(rulesBefore);
});

test('arrow keys move a rectangle, a rule can be switched off, and the layout deep-links', async ({ page }) => {
  await open(page);
  const n = obj(page, 'note');
  const before = await box(page, 'note');
  await n.focus();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  const after = await box(page, 'note');
  expect(before.x - after.x).toBeGreaterThan(8);
  await page.locator('.cl-rulelist li[data-n] input[data-act="toggle"]').first().uncheck();
  await expect(page.locator('.cl-rulelist li.off')).toHaveCount(1);
  await page.waitForTimeout(400);
  const url = page.url();
  expect(url).toContain('#/constrain?');
  await open(page, new URL(url).hash);
  await expect(page.locator('.cl-rulelist li.off')).toHaveCount(1);
  const reloaded = await box(page, 'note');
  expect(Math.abs(reloaded.x - after.x)).toBeLessThan(1.5);
});

test('span starts valid from the seeded form, and distribute and prefer are offered', async ({ page }) => {
  const errors = watch(page);
  await open(page);
  for (const kind of ['span', 'distribute', 'prefer']) {
    await page.locator('[data-f="k"]').selectOption(kind);
    await expect(page.locator('.cl-preview')).toHaveText(/simulate: (applied|adjusted)/);
  }
  await page.locator('[data-f="k"]').selectOption('distribute');
  await page.locator('[data-act="add"]').click();
  await expect(committed(page, 'ok')).toHaveText('true');
  await expect(page.locator('.cl-rulelist')).toContainText('distribute 480 of width');
  expect(mine(errors)).toEqual([]);
});

test('an adjusted move is explained, recorded, replayed and mirrored', async ({ page }) => {
  const errors = watch(page);
  await open(page);
  await expect(page.locator('.cl-mirror-svg rect')).toHaveCount(4);
  const badge = obj(page, 'badge');
  await badge.focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowUp');
  await expect(page.locator('.cl-why')).toContainText('badge inside container');
  await expect(page.locator('[data-json="diff"]')).toContainText('badge.y');
  await expect(page.locator('.cl-mirror-svg rect').nth(2)).toHaveAttribute('y', '12');
  const slider = page.locator('[data-replay]');
  await expect(slider).toHaveValue((await slider.getAttribute('max'))!);
  await page.locator('[data-replay]').fill('0');
  await expect(page.locator('.cl-replay-label')).toContainText('showing entry 0');
  await page.locator('[data-act="report"]').click();
  await expect(page.locator('.cl-export-note')).toContainText('verifyBugReport: matches');
  await expect(page.locator('.cl-export')).toHaveValue(/constrain-bug-report/);
  await page.locator('[data-act="reset"]').click();
  await expect(page.locator('.cl-replay-label')).toContainText('0 entries');
  await expect(page.locator('.cl-mirror-svg rect').nth(2)).toHaveAttribute('y', '28');
  expect(mine(errors)).toEqual([]);
});

test('the converter, palette and nonlinear tabs edit their own models, and a tab deep-links', async ({ page }) => {
  const errors = watch(page);
  await open(page);
  await page.locator('[data-tab="converter"]').click();
  const value = (model: string, name: string) => page.locator(`[data-model="${model}"] [data-v="${name}"]`);
  await value('temperature', 'fahrenheit').fill('212');
  await value('temperature', 'fahrenheit').press('Enter');
  await expect(value('temperature', 'celsius')).toHaveValue('100');
  await value('timeline', 'end').fill('10');
  await value('timeline', 'end').press('Enter');
  await expect(value('timeline', 'end')).toHaveValue('10');

  await page.locator('[data-tab="palette"]').click();
  await expect(page.locator('[data-css="accent"]')).toHaveText(/oklch\(/);
  await page.locator('[data-c="chroma"]').fill('0.37');
  await expect(page.locator('[data-pane="palette"] [data-out]')).toContainText('rejected: domain');
  await expect(page.locator('[data-n="chroma"]')).toHaveText('0.08');

  await page.locator('[data-tab="nonlinear"]').click();
  await value('area', 'width').fill('10');
  await value('area', 'width').press('Enter');
  await expect(value('area', 'width')).toHaveValue('10');
  const [h, a] = [await value('area', 'height').inputValue(), await value('area', 'area').inputValue()];
  expect(Math.abs(10 * Number(h) - Number(a))).toBeLessThan(0.05);

  await expect.poll(() => page.url()).toContain('tab=nonlinear');
  await page.reload();
  await expect(page.locator('[data-model="area"]')).toBeVisible();
  expect(mine(errors)).toEqual([]);
});
