import { test, expect, type Page } from '@playwright/test';

/** Iteration Pipes: the composed code runs as printed, the added stages, Stop, tee limits and the three small panels. */
test.use({ serviceWorkers: 'block' });

async function open(page: Page, stages?: unknown[], extra: Record<string, string> = {}) {
  const q = new URLSearchParams({ ...(stages ? { stages: JSON.stringify(stages) } : {}), ...extra }).toString();
  await page.goto(`./#/iteration${q ? `?${q}` : ''}`);
  await expect(page.locator('#host:not(.loading) .pg-iteration')).toBeVisible({ timeout: 30_000 });
}
const sink = (page: Page) => page.locator('#sinkList .val');

test('composed code defines or imports everything it calls', async ({ page }) => {
  await open(page, [{ kind: 'flatMap' }, { kind: 'zip', zipWith: 'index' }, { kind: 'zip' }, { kind: 'asyncMap' }]);
  const code = page.locator('#codePre');
  await expect(code).toContainText('transduceAsync(flatMap(x => [x, x * 10]))');
  await expect(code).toContainText('countAsync(0, Infinity, 1)');
  await expect(code).toContainText('async function* lettersAsync');
  await expect(code).toContainText('// simulated latency');
  await expect(code).not.toContainText(/flatMapTd|indexAsync|randomAsync/);
});

test('the added stages run', async ({ page }) => {
  // Every expression here is one of the planet's own stage defaults, so the link runs without waiting for Run.
  await open(page, [{ kind: 'dropWhile' }, { kind: 'takeWhile' }, { kind: 'distinct' }, { kind: 'partitionBy' }, { kind: 'interpose' }, { kind: 'enumerate' }], { speed: '30' });
  await expect(sink(page)).toHaveText(['[0,[5,6]]', '[1,"|"]', '[2,[7,8,9]]']);
});

test('Stop ends a pipeline that is waiting on its source', async ({ page }) => {
  await open(page, [], { src: JSON.stringify({ kind: 'ticker', intervalMs: 60_000 }) });
  const source = page.locator('#sourcePanel');
  await expect(source).toHaveClass(/locked/);
  await page.locator('[data-action="stop"]').click();
  await expect(source).not.toHaveClass(/locked/);
  await expect(page.locator('#errorBox')).toBeHidden();
});

test('tee overflow "error" stops the lane that runs ahead, and says why', async ({ page }) => {
  await open(page);
  await page.locator('#bpStart:disabled').waitFor();
  await page.locator('#bpStop').click();
  await page.locator('#bpTeeLimit').selectOption('1');
  await page.locator('#bpTeeOverflow').selectOption('error');
  await page.locator('#bpStart').click();
  await expect(page.locator('#bpLog')).toContainText('a branch already holds 1 unread items');
});

test('nothing below moves while the pipeline and the lab fill up', async ({ page }) => {
  test.slow(); // three full runs of the pipeline
  for (const width of [1400, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await open(page);
    await page.evaluate(() => document.fonts.ready);
    const top = () => page.locator('#lvA').evaluate((el) => Math.round(el.getBoundingClientRect().top + scrollY));
    const before = await top();
    const wide = () => page.evaluate(() => document.documentElement.scrollWidth);
    expect(await wide(), `${width}px, before the buffer is full`).toBeLessThanOrEqual(width);
    await expect(page.locator('#sinkList li')).toHaveCount(24); // the whole default run
    expect(await top(), `${width}px, with a full sink`).toBe(before);
    await page.locator('#bpBlocked:not([hidden])').waitFor(); // full, sooner or later: the producer is faster than the lanes
    expect(await top(), `${width}px, with a full buffer`).toBe(before);
    expect(await wide(), `${width}px, with a full buffer`).toBeLessThanOrEqual(width);
    await page.goto('about:blank');
  }
});

test('live values, time and transducePush panels', async ({ page }) => {
  await open(page);
  await page.locator('#lvA').click();
  await page.locator('#lvB').click();
  await expect(page.locator('#lvOut code')).toHaveText(['["a",1]']);
  await page.locator('#lvOp').selectOption('merge');
  await page.locator('#lvB').click();
  await expect(page.locator('#lvOut code')).toHaveText(['1']);

  await page.locator('#tmText').pressSequentially('abc', { delay: 20 });
  await expect(page.locator('#tmDebounce code')).toHaveText(['"abc"']);
  await expect(page.locator('#tmThrottle code')).toHaveText(['"a"', '"abc"']);

  await page.locator('#tpStep').click();
  await page.locator('#tpStep').click();
  await expect(page.locator('#tpHeld')).toHaveText('[1,2]');
  await page.locator('#tpStep').click();
  await expect(page.locator('#tpOut code')).toHaveText(['[1,2,3]']);
});
