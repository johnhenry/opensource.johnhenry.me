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

test('after the reload for a missing chunk, the page says that the math server did not load', async ({ page }) => {
  // Only chunks that the click asks for are missing. The page needs the others to start again after the reload.
  const loaded = new Set<string>();
  page.on('request', (request) => loaded.add(request.url()));
  await page.goto('./#/mcpq');
  await expect(page.locator('.mq-tool option[value="echo"]')).toHaveCount(1);
  await expect(page.locator('.mq-out')).not.toHaveClass(/busy/);
  const there = new Set(loaded);
  const missing = (url: URL) => url.pathname.endsWith('.js') && !there.has(url.href);
  await page.route(missing, (route) => route.abort());
  const reloaded = page.waitForEvent('load');
  await page.locator('.mq-tab[data-kind="math"]').click();
  await reloaded;
  await expect(page.locator('.mq-out')).toContainText('failed to load @johnhenry/math-plus-mcp. The page has reloaded');
  await expect(page.locator('.mq-tab.on')).toHaveAttribute('data-kind', 'demo');
  await page.unroute(missing);
  // Said once
  await page.reload();
  await expect(page.locator('.mq-out')).toContainText('Pick a tool');
  await page.locator('.mq-tab[data-kind="math"]').click();
  await expect(page.locator('.mq-tool option')).toHaveCount(16);
});

test('a link gives a field only a value that the field can show', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const link = (args: unknown) => `./#/mcpq?server=math&tool=symbolic_limit&args=${encodeURIComponent(JSON.stringify(args))}`;
  for (const point of [{ toString: 'x' }, [1], null]) {
    await page.goto('about:blank');
    await page.goto(link({ variable: 't', point }));
    await expect(page.locator('.mq-form [data-k="variable"]'), JSON.stringify(point)).toHaveValue('t');
    await expect(page.locator('.mq-form [data-k="point"]')).toHaveValue('0');
  }
  for (const point of [2, 'inf']) {
    await page.goto('about:blank');
    await page.goto(link({ point }));
    await expect(page.locator('.mq-form [data-k="point"]')).toHaveValue(String(point));
  }
  expect(errors).toEqual([]);
});

test('leaving while a server starts does not write into the address of the next planet', async ({ page }) => {
  // Click as soon as the tabs are there, and leave a little later: the planet has not finished opening.
  await page.addInitScript(() => {
    const wait = Number(new URLSearchParams(location.search).get('leave'));
    const mo = new MutationObserver(() => {
      const tab = document.querySelector<HTMLElement>('.mq-tab[data-kind="math"]');
      if (!tab) return;
      mo.disconnect();
      tab.click();
      setTimeout(() => { location.hash = '#/spintax'; }, wait);
    });
    mo.observe(document, { childList: true, subtree: true });
  });
  for (const wait of [0, 50, 100, 150, 200, 300, 400, 600]) {
    await page.goto(`./?leave=${wait}#/mcpq`);
    await expect(page.locator('.pg-mcpq')).toHaveCount(0);
    await expect(page).toHaveURL(/#\/spintax/);
    await page.waitForTimeout(900);
    expect(page.url(), `left after ${wait} ms`).not.toMatch(/server=|policy=|tool=/);
  }
});
