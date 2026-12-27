import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

/**
 * A request to a local address makes browsers ask "Allow this site to connect to devices on your local network?". So opening
 * any page must make none; only a button that says so may. The local addresses are stubbed, so no companion is needed.
 *
 * The sweep over every page is also the smoke test for every planet: it fails if a planet's module fails to load or its
 * mount throws (the router then shows `#host.error`), or if the page throws an uncaught error while it settles.
 */
test.use({ serviceWorkers: 'block' }); // WebKit hides a page's requests from page.route() while the Orrery's service worker is active

const ids = [...readFileSync(new URL('../src/registry.ts', import.meta.url), 'utf8').matchAll(/\{ id: '([\w-]+)'/g)].map((m) => m[1]);
const LOCAL = /^(localhost|127\.|0\.0\.0\.0|\[|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|.*\.local$)/;

/** Records every http(s) or ws(s) request to a local address other than the server under test. */
async function watchLocal(page: Page, own: string, manifest?: object) {
  const hits: string[] = [];
  const host = new URL(own).host;
  const isLocal = (u: URL) => /^(http|ws)/.test(u.protocol) && u.host !== host && LOCAL.test(u.hostname);
  await page.route(isLocal, async (route) => {
    hits.push(route.request().url());
    if (manifest && route.request().url().endsWith('/orrery.json')) await route.fulfill({ json: manifest, headers: { 'access-control-allow-origin': '*' } });
    else await route.abort('connectionrefused');
  });
  await page.routeWebSocket(isLocal, (ws) => { hits.push(ws.url()); void ws.close(); });
  return hits;
}
// Not a planet's error: `serviceWorkers: 'block'` makes Playwright run `if (navigator.serviceWorker) ...` in every frame, and
// reading that property throws in a sandboxed frame without allow-same-origin (the andbox and jth planets make one).
const BLOCK_SCRIPT_IN_SANDBOX = /Failed to read the 'serviceWorker' property from 'Navigator'/;
const manifest = { name: 'stub', port: 7777, node: 'v26', platform: 'test', arch: 'test', demos: [{ id: 'letterpress', describe: '', ok: true, error: null }] };

test('the registry was read', () => expect(ids.length).toBeGreaterThan(40));

for (const id of ['', 'settings', ...ids]) {
  test(`opening ${id ? `#/${id}` : 'the home page'} mounts it and contacts no local address`, async ({ page, baseURL, browserName }) => {
    test.skip(browserName !== 'chromium', 'the same requests in every engine; one sweep of every page is enough');
    const hits = await watchLocal(page, baseURL!);
    const thrown: string[] = [];
    page.on('pageerror', (err) => { if (!BLOCK_SCRIPT_IN_SANDBOX.test(String(err))) thrown.push(String(err?.stack ?? err)); });
    await page.goto(`./#/${id}`);
    await expect(page.locator('#app > *').first()).toBeAttached();
    await expect(page.locator('#host.loading')).toHaveCount(0, { timeout: 30_000 });
    // Raijin posts its first block by itself; wait for that. Elsewhere, give late requests a moment.
    if (id === 'raijin') await expect(page.locator('.rj-da-card')).toHaveCount(3, { timeout: 30_000 });
    else await page.waitForTimeout(1500);
    // The router turns #host into the error pane, with the stack as its text, when a planet fails to load or mount.
    const failed = page.locator('#host.error');
    expect((await failed.count()) ? await failed.innerText() : '', 'the planet failed to load').toBe('');
    expect(thrown, 'uncaught errors on the page').toEqual([]);
    expect(hits).toEqual([]);
  });
}

test('a planet connects on its button, stays connected on reload, and a new tab starts quiet', async ({ page, context, baseURL }) => {
  const hits = await watchLocal(page, baseURL!, manifest);
  await page.goto('./#/letterpress');
  await expect(page.locator('.companion-banner.fallback')).toContainText('local network');
  expect(hits).toEqual([]);
  await page.click('[data-companion-connect]');
  await expect(page.locator('.companion-banner.live')).toBeVisible();
  expect(hits[0]).toBe('http://localhost:7777/orrery.json');
  await page.reload();
  await expect(page.locator('.companion-banner.live')).toBeVisible();

  const other = await context.newPage();
  const otherHits = await watchLocal(other, baseURL!, manifest);
  await other.goto('./#/letterpress');
  await expect(other.locator('.companion-banner.fallback')).toBeVisible();
  expect(otherHits).toEqual([]);
});

test('a refused connection says so and can be tried again', async ({ page, baseURL }) => {
  const hits = await watchLocal(page, baseURL!);
  await page.goto('./#/letterpress');
  await page.click('[data-companion-connect]');
  await expect(page.locator('.companion-banner .note')).toContainText('No answer from http://localhost:7777');
  await expect(page.locator('.companion-banner .note')).not.toContainText('Safari'); // this page is http, so nothing blocks it
  await expect(page.locator('[data-companion-connect]')).toBeEnabled();
  expect(hits).toHaveLength(1);
});

test('on an https page, a refused connection also names the Safari block', async ({ page, baseURL, browserName }) => {
  test.skip(browserName === 'firefox', "the page never renders from the stand-in https address in Playwright's Firefox (cause unknown); the note depends on the address, not the engine");
  // The deployed site is https. Serve this build under an https address, without a server for it.
  const site = 'https://orrery.test';
  await page.route(`${site}/**`, async (route) => {
    const r = await route.fetch({ url: route.request().url().replace(site, new URL(baseURL!).origin) });
    await route.fulfill({ response: r });
  });
  await watchLocal(page, site);
  await page.goto(`${site}/orrery/#/letterpress`);
  await page.click('[data-companion-connect]');
  await expect(page.locator('.companion-banner .note')).toContainText('Safari always blocks this');
  await page.goto(`${site}/orrery/#/settings`);
  await page.click('#cprobe');
  await expect(page.locator('#cstatus')).toContainText('Safari always blocks this');
});

test('Settings connects on its button and colours the home page plugs', async ({ page, baseURL }) => {
  const hits = await watchLocal(page, baseURL!, manifest);
  await page.goto('./#/settings');
  await expect(page.locator('#cstatus')).toContainText('Not connected');
  expect(hits).toEqual([]);
  await page.click('#cprobe');
  await expect(page.locator('#cstatus')).toContainText('Reachable');
  await expect(page.locator('.home .planet .companion-plug[data-companion=letterpress]')).toHaveClass(/live/);
});

test('Raijin contacts a Celestia node only from its button', async ({ page, baseURL }) => {
  const hits = await watchLocal(page, baseURL!);
  await page.goto('./#/raijin');
  await expect(page.locator('.rj-da-card').nth(1)).toContainText('Not tried yet');
  expect(hits).toEqual([]);
  // By keyboard: new blocks move the button down, and a mouse click is lost when that happens between press and release (#176).
  await page.locator('[data-a=da-run]').press('Enter');
  await expect.poll(() => hits.length).toBeGreaterThan(0);
  expect(hits[0]).toContain('localhost:26658');
});
