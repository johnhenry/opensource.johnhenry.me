import { test, expect, type Page } from '@playwright/test';

/**
 * Trio Desk (#/trio): window-algebra windows that each host a live ecmanim scene, linked by Constrain (between windows) and
 * placed by Constrain (inside each scene), with one history across all three and the shared result contract shown side by side.
 */

const PLANET = '#/trio';
const errorsOf = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  return errors;
};
const mine = (errors: string[]) => errors.filter((e) => !/favicon|fonts\.g|ERR_FAILED|net::|Failed to load resource|orrery\.json|Not allowed to request resource|ResizeObserver loop/i.test(e));

async function open(page: Page, hash = PLANET) {
  await page.goto('about:blank');
  await page.goto(`./${hash}`);
  await expect(page.locator('.pg-trio wa-stage')).toBeVisible();
  for (const k of ['chart', 'title', 'orbit']) await expect(page.locator(`.tr-status[data-kind="${k}"][data-draws]`)).toBeVisible();
  await page.locator('wa-stage').evaluate((el) => el.scrollIntoView({ block: 'center' }));
}
const status = (page: Page, kind: string) => page.locator(`.tr-status[data-kind="${kind}"]`);
/** A scene only draws while its window is on screen, so every read first brings the stage into view (the controls above it scroll it away). */
const show = (page: Page) => page.locator('wa-stage').evaluate((el) => el.scrollIntoView({ block: 'center' }));
const raw = async (page: Page, kind: string, attr: string) => Number(await status(page, kind).getAttribute(`data-${attr}`));
const num = async (page: Page, kind: string, attr: string) => { await show(page); return raw(page, kind, attr); };
const rect = async (page: Page, id: string) => {
  const [b, s] = await Promise.all([page.locator(`wa-stage wm-view[data-view="${id}"]`).boundingBox(), page.locator('wa-stage').boundingBox()]);
  return { x: b!.x - s!.x, y: b!.y - s!.y, width: b!.width, height: b!.height };
};
const handle = (page: Page, id: string) => page.locator(`wa-stage wm-view[data-view="${id}"] [data-wm-handle="move"]`);
const pos = (page: Page) => page.locator('[data-pos]');
const card = (page: Page, k: string) => page.locator(`[data-contract="${k}"]`);
const totalProblems = async (page: Page) => (await Promise.all(['chart', 'title', 'orbit'].map(async (k) => (await num(page, k, 'overlaps')) + (await num(page, k, 'cut'))))).reduce((a, b) => a + b, 0);

async function drag(page: Page, id: string, dx: number, dy: number, hold: string[] = []) {
  await page.locator('wa-stage').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const b = (await handle(page, id).boundingBox())!;
  const x = b.x + 60, y = b.y + b.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 4 });
  await page.mouse.move(x + dx, y + dy, { steps: 4 });
  for (const k of hold) await page.keyboard.down(k);
  await page.mouse.up();
  for (const k of hold) await page.keyboard.up(k);
}

test('the default desk: three live scenes, two active links, labels legible, and all three contracts shown with one shape', async ({ page }) => {
  const errors = errorsOf(page);
  await open(page);
  await expect(page.locator('wa-stage wm-view')).toHaveCount(3);
  await expect(page.locator('[data-linkcount]')).toHaveAttribute('data-count', '2');
  await expect(page.locator('[data-links-list] [data-state="active"]')).toHaveCount(2);
  // every scene placed its labels with Constrain and left nothing overlapping or cut off
  for (const k of ['chart', 'title', 'orbit']) await expect(status(page, k)).toHaveAttribute('data-hook', 'ok:applied');
  await expect.poll(() => totalProblems(page)).toBe(0);
  await expect(page.locator('button[data-mode="constrain"]')).toHaveAttribute('aria-pressed', 'true');
  // the shared contract, side by side, same fields from all three
  for (const k of ['wa', 'constrain', 'ecmanim']) {
    await expect(card(page, k).locator('[data-field="ok"]')).toHaveText('true');
    await expect(card(page, k).locator('[data-field="outcome"]')).toHaveText('applied');
  }
  await expect(page.locator('[data-shape]')).toHaveAttribute('data-same', 'true');
  await expect(page.locator('.tr-contract a[href="https://opensource.johnhenry.me/constrain/shared-contract/"]')).toBeVisible();
  expect(mine(errors)).toEqual([]);
});

test('native placement leaves labels overlapping; Constrain placement fixes the same scenes', async ({ page }) => {
  await open(page, `${PLANET}?m=native`);
  await expect(page.locator('button[data-mode="native"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(status(page, 'title')).toHaveAttribute('data-placement', 'native');
  await expect.poll(async () => await num(page, 'title', 'overlaps')).toBeGreaterThan(0);
  await expect.poll(async () => await num(page, 'chart', 'overlaps')).toBeGreaterThan(0);
  await page.locator('button[data-mode="stacking"]').click();
  await expect(status(page, 'chart')).toHaveAttribute('data-placement', 'stacking');
  await expect.poll(async () => await num(page, 'chart', 'overlaps')).toBe(0);
  await page.locator('button[data-mode="constrain"]').click();
  await expect(status(page, 'title')).toHaveAttribute('data-placement', 'constrain');
  await expect.poll(() => totalProblems(page)).toBe(0);
});

test('resizing the chart carries its partners and every scene re-measures and re-places its labels', async ({ page }) => {
  const errors = errorsOf(page);
  await open(page);
  const c0 = await rect(page, 'chart'), t0 = await rect(page, 'title'), o0 = await rect(page, 'orbit');
  const w0 = await num(page, 'chart', 'w'), ow0 = await num(page, 'orbit', 'w');
  const d0 = await num(page, 'chart', 'draws');
  for (let i = 0; i < 3; i++) await page.locator('[data-act="narrower"]').click();
  await expect.poll(async () => Math.round((await rect(page, 'chart')).width)).toBe(Math.round(c0.width - 120));
  const c1 = await rect(page, 'chart'), t1 = await rect(page, 'title'), o1 = await rect(page, 'orbit');
  expect(Math.round(o1.width)).toBe(Math.round(c1.width)); // equal widths (chart-orbit)
  expect(Math.round(t1.height)).toBe(Math.round(c1.height)); // equal heights, tops aligned (chart-title)
  expect(Math.round(t1.y)).toBe(Math.round(c1.y));
  expect(Math.round(t1.x - (c1.x + c1.width))).toBe(Math.round(t0.x - (c0.x + c0.width))); // the gap holds: the title card moved left
  expect(Math.round(o1.y - (c1.y + c1.height))).toBe(Math.round(o0.y - (c0.y + c0.height)));
  // the scenes saw the new size and drew again, with legible labels
  await expect.poll(async () => await num(page, 'chart', 'w')).toBeLessThan(w0 - 80);
  await expect.poll(async () => await num(page, 'orbit', 'w')).toBeLessThan(ow0 - 80);
  expect(await num(page, 'chart', 'draws')).toBeGreaterThan(d0);
  await expect.poll(() => totalProblems(page)).toBe(0);
  expect(mine(errors)).toEqual([]);
});

test('dragging a linked window moves its partners together, and the whole drag is one history step', async ({ page }) => {
  await open(page);
  const before = Number(await pos(page).getAttribute('data-total'));
  const c0 = await rect(page, 'chart'), t0 = await rect(page, 'title'), o0 = await rect(page, 'orbit');
  await drag(page, 'chart', 40, 36);
  await expect.poll(async () => Math.round((await rect(page, 'orbit')).y - o0.y)).toBeGreaterThan(10);
  const c1 = await rect(page, 'chart'), t1 = await rect(page, 'title'), o1 = await rect(page, 'orbit');
  expect(Math.round(t1.x - t0.x)).toBe(Math.round(c1.x - c0.x));
  expect(Math.round(t1.y - t0.y)).toBe(Math.round(c1.y - c0.y));
  expect(Math.round(o1.y - o0.y)).toBe(Math.round(c1.y - c0.y));
  await expect(pos(page)).toHaveAttribute('data-total', String(before + 1));
  await page.locator('[data-act="undo"]').click();
  await expect.poll(async () => Math.round((await rect(page, 'orbit')).y)).toBe(Math.round(o0.y));
  // the contract card shows the drag's real result
  await expect(card(page, 'wa').locator('[data-field="ok"]')).toHaveText('true');
});

test('links off (bypass) lets a window move alone; the link is kept', async ({ page }) => {
  await open(page);
  const t0 = await rect(page, 'title');
  await page.locator('[data-links]').uncheck();
  await drag(page, 'chart', 0, 40);
  await expect.poll(async () => (await rect(page, 'chart')).y).toBeGreaterThan(30);
  expect(Math.round((await rect(page, 'title')).y)).toBe(Math.round(t0.y));
  await expect(page.locator('[data-linkcount]')).toHaveAttribute('data-count', '2');
});

test('one scrubber and one Replay walk windows, links and scenes together, deterministically', async ({ page }) => {
  const errors = errorsOf(page);
  await open(page);
  const c0 = await rect(page, 'chart');
  const w0 = await num(page, 'chart', 'w');
  await page.locator('[data-act="narrower"]').click();
  await page.locator('[data-act="narrower"]').click();
  await page.locator('[data-scene-n="chart"]').fill('4'); // scene state lives in the window's data: it is a history step too
  await expect(pos(page)).toHaveAttribute('data-total', '3');
  await expect(pos(page)).toHaveAttribute('data-pos', '3');
  const sig = async () => JSON.stringify([await num(page, 'chart', 'overlaps'), await num(page, 'chart', 'w'), await num(page, 'orbit', 'w')]);
  // The scenes redraw after the desk changes, and on a busy machine two redraws can be further apart than any fixed wait. So
  // wait until the chart reports that it drew the end state: two 40px narrower steps, four series,
  // and the orbit window, which is linked to the chart's width.
  const wEnd = w0 - 80;
  const drawn = async () => [await num(page, 'chart', 'w'), await num(page, 'chart', 'n'), await num(page, 'orbit', 'w')];
  await expect.poll(drawn).toEqual([wEnd, 4, wEnd]);
  const endSig = await sig();
  // scrub to the start: the windows, the series count and the scenes all go back
  await page.locator('[data-scrub]').fill('0');
  await expect(pos(page)).toHaveAttribute('data-pos', '0');
  await expect.poll(async () => Math.round((await rect(page, 'chart')).width)).toBe(Math.round(c0.width));
  await expect(page.locator('[data-scene-n="chart"]')).toHaveValue('6');
  await expect.poll(async () => await num(page, 'chart', 'w')).toBeGreaterThan(wEnd);
  // Replay plays every step forward and ends where it was: the same size, the same series, the same placement report
  await page.locator('[data-act="replay"]').click();
  await expect(pos(page)).toHaveAttribute('data-pos', '3', { timeout: 15_000 });
  await expect(page.locator('[data-scene-n="chart"]')).toHaveValue('4');
  await expect.poll(() => sig()).toBe(endSig);
  await expect.poll(() => totalProblems(page)).toBe(0);
  expect(mine(errors)).toEqual([]);
});

test('a Shift-release turns a drop into a link (createSnap); Unlink removes it, and Undo takes the link and the drop back together', async ({ page }) => {
  await open(page);
  await page.locator('[data-act="link-remove"][data-link-id="chart-title"]').click();
  await expect(page.locator('[data-linkcount]')).toHaveAttribute('data-count', '1');
  await drag(page, 'title', 60, 120);
  const total = Number(await pos(page).getAttribute('data-total'));
  const c = await rect(page, 'chart'), t = await rect(page, 'title');
  await drag(page, 'title', Math.round(c.x + c.width + 14 - t.x), Math.round(c.y - t.y + 5), ['Shift']);
  await expect(page.locator('[data-linkcount]')).toHaveAttribute('data-count', '2');
  await expect(page.locator('[data-link-msg]')).toContainText('linked');
  await expect(pos(page)).toHaveAttribute('data-total', String(total + 1));
  await page.locator('[data-act="undo"]').click();
  await expect(page.locator('[data-linkcount]')).toHaveAttribute('data-count', '1');
});

test('a link can be inspected on the overlay, turned off and on', async ({ page }) => {
  await open(page);
  await page.locator('[data-act="link-inspect"][data-link-id="chart-orbit"]').click();
  await expect(page.locator('[data-link-msg]')).toContainText('link-size');
  await page.locator('[data-act="link-toggle"][data-link-id="chart-orbit"]').click();
  await expect(page.locator('[data-links-list] [data-state="disabled"]')).toHaveCount(1);
  await page.locator('[data-act="link-toggle"][data-link-id="chart-orbit"]').click();
  await expect(page.locator('[data-links-list] [data-state="active"]')).toHaveCount(2);
});

test('Provoke a refusal: each library reports it with the same shape (ok, outcome, reason, category)', async ({ page }) => {
  await open(page);
  await page.locator('[data-act="provoke"]').click();
  for (const k of ['wa', 'constrain', 'ecmanim']) {
    await expect(card(page, k).locator('[data-field="ok"]')).toHaveText('false');
    await expect(card(page, k)).not.toHaveAttribute('data-outcome', 'applied');
    await expect(card(page, k).locator('[data-field="reason"]')).not.toContainText('none');
    await expect(card(page, k).locator('[data-field="category"]')).not.toContainText('none');
  }
  await expect(page.locator('[data-shape]')).toHaveAttribute('data-same', 'true');
  await expect(status(page, 'chart')).toHaveAttribute('data-hook', /^rejected:/);
  await page.locator('[data-act="clearpin"]').click();
  await expect(status(page, 'chart')).toHaveAttribute('data-hook', 'ok:applied');
});

test('deep links: the label mode, links, series count and window boxes survive a reload', async ({ page }) => {
  await open(page, `${PLANET}?m=stacking&lk=0&n=4`);
  await expect(page.locator('button[data-mode="stacking"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-links]')).not.toBeChecked();
  await expect(page.locator('[data-scene-n="chart"]')).toHaveValue('4');
  await page.locator('[data-act="wider"]').click();
  await expect.poll(() => page.evaluate(() => location.hash)).toMatch(/c=\d+\.\d+\.\d+\.\d+/);
  const hash = await page.evaluate(() => location.hash);
  const w = (await rect(page, 'chart')).width;
  await open(page, hash.replace(/^#/, '#'));
  await expect.poll(async () => Math.round((await rect(page, 'chart')).width)).toBe(Math.round(w));
  await expect(page.locator('button[data-mode="stacking"]')).toHaveAttribute('aria-pressed', 'true');
});

test('scenes pause when their window is off screen, and leaving the planet stops every loop', async ({ page }) => {
  await page.addInitScript(() => {
    (window as any).__trioDrawsAfterLeave = 0;
    (window as any).__trioLeft = false;
    (window as any).__trioDraws = 0;
    const orig = CanvasRenderingContext2D.prototype.fillRect;
    CanvasRenderingContext2D.prototype.fillRect = function (...a: [number, number, number, number]) {
      if ((this.canvas as HTMLCanvasElement).className === 'tr-canvas-el') { (window as any).__trioDraws++; if ((window as any).__trioLeft) (window as any).__trioDrawsAfterLeave++; }
      return orig.apply(this, a);
    };
  });
  const errors = errorsOf(page);
  await open(page);
  // the orbit animates (capped); after scrolling the stage out of view every scene is paused
  const rate = await status(page, 'orbit').evaluate(async (el) => {
    // Count and clock are both read in the page: a slow round trip to the browser would otherwise add draws, but no time.
    const start = performance.now(), before = Number((el as HTMLElement).dataset.draws);
    await new Promise((r) => setTimeout(r, 1000));
    return (Number((el as HTMLElement).dataset.draws) - before) / ((performance.now() - start) / 1000);
  });
  expect(rate).toBeGreaterThan(0);
  expect(rate).toBeLessThan(26); // capped near 20 fps, not one draw per display frame
  await page.locator('.tr-explain').evaluate((el) => el.scrollIntoView({ block: 'end' }));
  await page.locator('wa-stage').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().bottom + window.scrollY + 400));
  await expect(page.locator('[data-pipeline]')).toHaveAttribute('data-running', '0');
  const d3 = await raw(page, 'orbit', 'draws');
  await page.waitForTimeout(500);
  expect(await raw(page, 'orbit', 'draws')).toBe(d3);
  // back, then leave: nothing draws any more and the DOM is gone
  await page.locator('wa-stage').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await expect(page.locator('[data-pipeline]')).toHaveAttribute('data-running', '3');
  expect(await page.evaluate(() => (window as any).__trioDraws)).toBeGreaterThan(0); // the probe really sees the scenes draw
  await page.evaluate(() => { location.hash = '#/'; });
  await expect(page.locator('.pg-trio')).toHaveCount(0);
  await page.evaluate(() => { (window as any).__trioLeft = true; }); // from here on, any draw to a scene canvas is a loop that was not stopped
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => (window as any).__trioDrawsAfterLeave)).toBe(0);
  expect(mine(errors)).toEqual([]);
});

test('a scripted edit session: commit is one undo step, cancel leaves none', async ({ page }) => {
  const errors = errorsOf(page);
  await open(page);
  const total = async () => Number(await pos(page).getAttribute('data-total'));
  const width = async () => Math.round((await page.locator('wa-stage wm-view[data-view="chart"]').boundingBox())!.width);
  const w0 = await width(), t0 = await total();
  await page.locator('[data-act="scripted"]').click();
  await expect(page.locator('[data-msg]')).toContainText('committed');
  await expect.poll(width).toBeLessThan(w0 - 50);
  expect(await total()).toBe(t0 + 1);
  await expect(pos(page)).toContainText('Scripted resize');
  const w1 = await width();
  await page.locator('[data-act="scriptedcancel"]').click();
  await expect(page.locator('[data-msg]')).toContainText('cancelled');
  await expect.poll(width).toBe(w1);
  expect(await total()).toBe(t0 + 1);
  await page.locator('[data-act="undo"]').click();
  await expect.poll(width).toBe(w0);
  expect(mine(errors)).toEqual([]);
});
