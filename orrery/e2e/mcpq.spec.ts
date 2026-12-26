import { test, expect } from '@playwright/test';

// In WebKit, a request that the site's service worker answers does not reach page.route().
test.use({ serviceWorkers: 'block' });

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

test('a click on the other server while one still starts is served afterwards', async ({ page }) => {
  // Click in the same task in which the tabs appear: the demo has only begun to start.
  await page.addInitScript(() => {
    const mo = new MutationObserver(() => {
      const tab = document.querySelector<HTMLElement>('.mq-tab[data-kind="math"]');
      if (tab) { mo.disconnect(); tab.click(); }
    });
    mo.observe(document, { childList: true, subtree: true });
  });
  await page.goto('./#/mcpq');
  await expect(page.locator('.mq-tool option')).toHaveCount(16);
  await expect(page.locator('.mq-tab.on')).toHaveAttribute('data-kind', 'math');
  // The "loading" text does not outlive the loading
  await expect(page.locator('.mq-out')).toContainText('Pick a tool');

  // Three clicks in a row: the last one counts
  await page.evaluate(() => {
    for (const k of ['demo', 'math', 'demo']) document.querySelector<HTMLElement>(`.mq-tab[data-kind="${k}"]`)!.click();
  });
  await expect(page.locator('.mq-tool option[value="echo"]')).toHaveCount(1);
  await expect(page.locator('.mq-tab.on')).toHaveAttribute('data-kind', 'demo');
});

test('a click on "demo" while the math server loads is served afterwards', async ({ page }) => {
  await page.goto('./#/mcpq');
  await expect(page.locator('.mq-tool option[value="echo"]')).toHaveCount(1);
  await expect(page.locator('.mq-out')).not.toHaveClass(/busy/);
  let release!: () => void;
  const gate = new Promise<void>((r) => { release = r; });
  await page.route('**/*.js', async (route) => { await gate; await route.continue(); });
  await page.locator('.mq-tab[data-kind="math"]').click();
  await expect(page.locator('.mq-out')).toContainText('loading');
  await page.locator('.mq-tab[data-kind="demo"]').click();
  release();
  await expect(page.locator('.mq-out')).toContainText('Pick a tool');
  await expect(page.locator('.mq-tab.on')).toHaveAttribute('data-kind', 'demo');
  await page.locator('.mq-tool').selectOption('echo');
  await page.locator('.mq-call').click();
  await expect(page.locator('.mq-out')).toHaveClass(/\bok\b/);
});

test('when the math server does not load, the demo comes back and the error is shown', async ({ page }) => {
  // The page reloads once for a missing chunk; as if that had just happened
  await page.addInitScript(() => sessionStorage.setItem('orrery-stale-chunk-reload-at', String(Date.now())));
  await page.goto('./#/mcpq');
  await expect(page.locator('.mq-out')).not.toHaveClass(/busy/);
  await expect(page.locator('.mq-tool option[value="echo"]')).toHaveCount(1);
  await page.route('**/*.js', (route) => route.abort());
  await page.locator('.mq-tab[data-kind="math"]').click();
  await expect(page.locator('.mq-out')).toContainText('failed to load');
  await expect(page.locator('.mq-tab.on')).toHaveAttribute('data-kind', 'demo');
  await expect(page.locator('.mq-tool option[value="echo"]')).toHaveCount(1);
});
