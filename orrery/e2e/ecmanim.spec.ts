import { test, expect, type Page } from '@playwright/test';

/**
 * Ecmanim Stage planet (#/ecmanim): the Stage still plays a Scene on canvas with the bundled ecmanim, a Math Observatory handoff
 * still builds a Scene, and the "Legible labels" tab places crowded chart labels three ways (native, stacking, constrain) with
 * ecmanim's placement hook and inspector, the constraint solver coming from @johnhenry/constrain/ecmanim.
 */

function watch(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  return errors;
}
const mine = (errors: string[]) => errors.filter((e) => !/favicon|fonts\.g|ERR_FAILED|net::|Failed to load resource|orrery\.json|Not allowed to request resource|downloadable font/i.test(e));

async function open(page: Page, hash = '#/ecmanim') {
  await page.goto('about:blank');
  await page.goto(`./${hash}`);
  await expect(page.locator('.pg-ecmanim')).toBeVisible();
}

const rowOf = (page: Page, strategy: string) => page.locator('.em-lb-table tbody tr', { hasText: strategy });
const cell = (page: Page, strategy: string, n: number) => rowOf(page, strategy).locator('td').nth(n);

test('stage: the first preset plays on the canvas with the pinned library', async ({ page }) => {
  const errors = watch(page);
  await open(page);
  await expect(page.locator('.em-state')).toHaveText(/playing|done/, { timeout: 30_000 });
  await expect(page.locator('.em-frames')).not.toHaveText('frame 0', { timeout: 30_000 });
  // something other than the background was painted
  const painted = await page.locator('.em-panel[data-panel="stage"] canvas').evaluate((c: HTMLCanvasElement) => {
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4 * 97) if (d[i] > 60 || d[i + 1] > 60 || d[i + 2] > 80) n++;
    return n;
  });
  expect(painted).toBeGreaterThan(0);
  expect(mine(errors)).toEqual([]);
});

test('stage: a Math Observatory handoff still builds a Scene', async ({ page }) => {
  const errors = watch(page);
  await page.goto('about:blank');
  await page.goto('./#/hashish');
  await page.evaluate(() => sessionStorage.setItem('orrery:handoff', JSON.stringify({
    from: 'math', to: 'ecmanim', kind: 'math-graph', at: Date.now(),
    payload: { expr: 'sin(a*x)/x', xRange: [-6, 6], a: 2 },
  })));
  await page.goto('./#/ecmanim');
  await expect(page.locator('.handoff-banner')).toContainText('symbolic function');
  await expect(page.locator('.em-tab-math')).toBeVisible();
  await expect(page.locator('.em-code')).toContainText('Symbolic.compile');
  await expect(page.locator('.em-state')).toHaveText(/playing|done/, { timeout: 30_000 });
  expect(mine(errors)).toEqual([]);
});

test('legible labels: crowded labels overlap natively, and both solvers clear them', async ({ page }) => {
  const errors = watch(page);
  await open(page, '#/ecmanim?tab=labels');
  await expect(page.locator('.em-lb-table tbody tr')).toHaveCount(3, { timeout: 45_000 });

  // native: no hook, labels pile up and the inspector says so
  expect(Number(await cell(page, 'native', 1).textContent())).toBeGreaterThan(0);
  // stacking and constrain: nothing overlaps, nothing is clipped, and the gap is kept
  for (const s of ['stacking', 'constrain']) {
    await expect(cell(page, s, 1)).toHaveText('0');
    await expect(cell(page, s, 2)).toHaveText('0');
    expect(Number(await cell(page, s, 4).textContent())).toBeGreaterThanOrEqual(0.099);
    await expect(cell(page, s, 5)).toHaveText('yes');
  }
  // constrain moves the labels less than stacking does
  expect(Number(await cell(page, 'constrain', 3).textContent())).toBeLessThan(Number(await cell(page, 'stacking', 3).textContent()));

  // default strategy is constrain: its hook applied and the source shows the adapter
  await expect(page.locator('.em-lb-hook')).toContainText('applied');
  await expect(page.locator('.em-lb-code')).toContainText('createTopLeftSolver');
  await expect(page.locator('.em-lb-problems')).toContainText('every label is legible');
  expect(mine(errors)).toEqual([]);
});

test('legible labels: switching to native shows the overlaps and rewrites the source; the state is in the link', async ({ page }) => {
  const errors = watch(page);
  await open(page, '#/ecmanim?tab=labels');
  await expect(page.locator('.em-lb-table tbody tr')).toHaveCount(3, { timeout: 45_000 });

  await page.locator('.em-lb-strategy [data-id="native"]').click();
  await expect(page.locator('.em-lb-hook')).toContainText('no placement hook', { timeout: 30_000 });
  await expect(page.locator('.em-lb-stats')).toContainText('overlapping pairs 7');
  await expect(page.locator('.em-lb-problems')).toContainText('text-overlap');
  await expect(page.locator('.em-lb-code')).not.toContainText('createTopLeftSolver');
  await expect(page.locator('.em-lb-code')).not.toContainText('attachPlacementHook(this');
  await expect.poll(() => page.evaluate(() => location.hash)).toContain('ls=native');

  await page.locator('.em-lb-strategy [data-id="stacking"]').click();
  await expect(page.locator('.em-lb-code')).toContainText('stackingSolver({ gap: GAP');
  await expect(page.locator('.em-lb-stats')).toContainText('overlapping pairs 0', { timeout: 30_000 });
  expect(mine(errors)).toEqual([]);
});

test('legible labels: a conflicting pin is rejected with the shared failure shape and the last good layout is kept', async ({ page }) => {
  const errors = watch(page);
  await open(page, '#/ecmanim?tab=labels&lp=true');
  await expect(page.locator('.em-lb-hook')).toContainText('rejected', { timeout: 45_000 });
  await expect(page.locator('.em-lb-hook')).toContainText('retained');
  await expect(page.locator('.em-lb-hook')).toContainText('conflict');
  await expect(page.locator('.em-lb-hook')).toContainText('pin:');
  // the retained layout is still legible
  await expect(page.locator('.em-lb-stats')).toContainText('overlapping pairs 0');
  expect(mine(errors)).toEqual([]);
});

test('legible labels: fewer series, a bigger font and no leaders re-run the scene', async ({ page }) => {
  const errors = watch(page);
  await open(page, '#/ecmanim?tab=labels&ls=native&ln=3&ll=false');
  await expect(page.locator('.em-lb-stats')).toContainText('overlapping pairs 2', { timeout: 45_000 });
  await expect(page.locator('.em-lb-code')).not.toContainText('after-placement');
  await page.locator('.em-lb-leaders').check();
  await expect(page.locator('.em-lb-code')).toContainText('after-placement');
  expect(mine(errors)).toEqual([]);
});

for (const [id, name] of [['tex', 'TeX'], ['charts', 'Charts'], ['camera', 'Camera'], ['particles', 'Particles'], ['shapes', 'Booleans and tables']]) {
  test(`stage: the ${name} preset plays to the end`, async ({ page }) => {
    const errors = watch(page);
    await open(page, `#/ecmanim?scene=${id}&speed=3`);
    await expect(page.locator('.em-tab.active').first()).toHaveText(name);
    await expect(page.locator('.em-state')).toHaveText('done', { timeout: 45_000 });
    await expect(page.locator('.em-err').first()).toBeHidden();
    expect(mine(errors)).toEqual([]);
  });
}

test('stage: the frame on the canvas can be inspected and saved as SVG', async ({ page }) => {
  const errors = watch(page);
  await open(page, '#/ecmanim?scene=shapes&speed=3');
  await expect(page.locator('.em-state')).toHaveText('done', { timeout: 45_000 });
  await page.locator('.em-inspect').click();
  await expect(page.locator('.em-report')).toContainText('inspectScene at t =');
  const download = page.waitForEvent('download');
  await page.locator('.em-svg').click();
  expect((await download).suggestedFilename()).toBe('shapes.svg');
  expect(mine(errors)).toEqual([]);
});
