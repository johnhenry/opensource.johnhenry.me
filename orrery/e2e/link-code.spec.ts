import { test, expect, type Page } from '@playwright/test';

/**
 * A planet's link (`#/<planet>?key=value`) can carry text for its editor, and a handoff from another planet can too. Text
 * that is not one of the planet's own presets must sit in the editor, unevaluated, until the visitor presses Run; markup
 * must be made safe before it is parsed into the page; and nothing from a link may reach the Node companion's routes that
 * evaluate source. Each case opens such a link with a payload that only sets a flag on the page.
 */
test.use({ serviceWorkers: 'block' }); // WebKit hides a page's requests from page.route() while the Orrery's service worker is active

const FLAG = '__linkCodeRan';
const SET = `globalThis.${FLAG} = (globalThis.${FLAG} || 0) + 1`;
const flag = (page: Page) => page.evaluate((k) => (globalThis as Record<string, unknown>)[k], FLAG);
const NOTICE = '.link-code-notice';

async function open(page: Page, id: string, query: Record<string, string> = {}) {
  const q = new URLSearchParams(query).toString();
  if (page.url() !== 'about:blank') await page.goto('about:blank'); // a planet reads its link when it mounts, so load afresh
  await page.goto(`./#/${id}${q ? `?${q}` : ''}`);
  await expect(page.locator('#host.loading')).toHaveCount(0, { timeout: 30_000 });
  await page.waitForTimeout(2500); // let every on-load run, timer and first request of the planet happen
}

/* ---- code in a link waits for Run ---- */

interface Case {
  id: string;
  /** The link's state: one value is code that sets the flag in the page. */
  query: Record<string, string>;
  /** The control that runs the code once the visitor has read it. Absent: the notice's own Run button. */
  run?: string;
  /** The editor that shows the code. */
  editor: string;
  /** Something the planet shows only after it has run code: proof that the default state still runs by itself. */
  ran: string;
}
const cases: Case[] = [
  { id: 'servant', query: { p: '-1', script: `${SET}; ctx.route('GET', '/', () => new Response('hi'));` }, run: '#sv-apply', editor: '#sv-script', ran: '#sv-status:has-text("✓ compiled")' },
  { id: 'dialback', query: { code: `(${SET}, (request) => new Response('hi'))` }, editor: '.pg-dialback .editor', ran: '.pg-dialback .resp-head .ok' },
  { id: 'converter', query: { text: `fetch((${SET}, 'https://example.com/'))` }, editor: '.pg-converter textarea >> nth=0', ran: '[data-out]:not(.error) >> nth=0' },
  { id: 'leserve', query: { src: `(${SET}, () => new Response('hi'))` }, run: '#send-btn', editor: '#src-input', ran: '#status-line .lsv-code' },
  { id: 'iteration', query: { stages: JSON.stringify([{ kind: 'map', expr: `(${SET}, (x) => x)` }]) }, run: '[data-action="run"]', editor: '[data-field="expr"] >> nth=0', ran: '#sinkList li >> nth=0' },
  // jth runs in a Worker, but ((inline JS)) also runs in the page when the stepper traces the program.
  { id: 'jth', query: { src: `1 ((s) => { ${SET}; }) peek;` }, editor: '.pg-jth textarea >> nth=0', ran: '.pg-jth .console:not(:empty)' },
];

for (const c of cases) {
  test(`#/${c.id}: code in the link waits for Run`, async ({ page }) => {
    await open(page, c.id, c.query);
    expect(await flag(page), 'the code ran on load').toBeUndefined();
    await expect(page.locator(c.editor)).toHaveValue(/__linkCodeRan/); // it is there to read
    await expect(page.locator(NOTICE)).toHaveText(/^This link carries code\. Review it, then press (Run|Apply script|Send)\./);
    await page.locator(c.run ?? `${NOTICE} button`).first().click();
    await expect.poll(() => flag(page), 'Run did not run the code').toBeGreaterThan(0);
    await expect(page.locator(NOTICE)).toHaveCount(0);
  });

  test(`#/${c.id}: the default state still runs by itself`, async ({ page }) => {
    await open(page, c.id);
    await expect(page.locator(c.ran)).toBeVisible();
    await expect(page.locator(NOTICE)).toHaveCount(0);
  });
}

test('#/andbox: code in the link is not started in the Worker until Run', async ({ page }) => {
  await open(page, 'andbox', { code: 'return "link-" + 6 * 7;' });
  await expect(page.locator(NOTICE)).toBeVisible();
  await expect(page.locator('.ab-result')).not.toContainText('link-42');
  await page.locator('[data-act=run]').click();
  await expect(page.locator('.ab-result')).toContainText('link-42');
  await expect(page.locator(NOTICE)).toHaveCount(0);
});

test('#/andbox: the default state still runs by itself', async ({ page }) => {
  await open(page, 'andbox');
  await expect(page.locator('.ab-result')).not.toHaveText(/^(…)?$/);
  await expect(page.locator(NOTICE)).toHaveCount(0);
});

test('code that is byte-identical to a preset is not held', async ({ page }) => {
  await open(page, 'leserve');
  const preset = await page.locator('#src-input').inputValue();
  await open(page, 'leserve', { src: preset, path: '/elsewhere' });
  await expect(page.locator('#path-input')).toHaveValue('/elsewhere');
  await expect(page.locator('#status-line .lsv-code')).toBeVisible();
  await expect(page.locator(NOTICE)).toHaveCount(0);
});

test('a link with no code in it behaves as before', async ({ page }) => {
  await open(page, 'servant', { p: '0' });
  await expect(page.locator('#sv-status')).toContainText('✓ compiled');
  await expect(page.locator(NOTICE)).toHaveCount(0);
});

/* ---- markup ---- */

test('#/domable: markup in the link is made safe before anything is built from it', async ({ page }) => {
  await open(page, 'domable', { pane: 'html', html: `<p>kept</p><img src="x:" onerror="${SET}"><svg onload="${SET}"></svg><a href="java\tscript:${SET}">a</a>` });
  expect(await flag(page), 'a handler in the markup ran').toBeUndefined();
  const stage = page.locator('.pg-domable [data-el="preview"] .stage');
  await expect(stage.locator('p')).toHaveText('kept');
  await expect(stage.locator('img')).toHaveCount(1);
  expect(await stage.innerHTML()).not.toMatch(/onerror|onload|script:/);
  await expect(page.locator('[data-el="dom-stat"]')).toContainText('3 handler(s) removed');
});

test('#/domable: an animation in the markup cannot give a link another address', async ({ page }) => {
  const shape = '<rect width="300" height="100" />';
  await open(page, 'domable', { pane: 'html', html: `<svg width="300" height="100"><a><set attributeName="href" to="javascript:void(${SET})" />${shape}</a></svg><svg width="9" height="9"><rect><animate attributeName="width" to="9" dur="1s" /></rect></svg>` });
  const stage = page.locator('.pg-domable [data-el="preview"] .stage');
  await stage.locator('a rect').click();
  await page.waitForTimeout(500);
  expect(await flag(page), 'the click ran the animated address').toBeUndefined();
  await expect(stage.locator('set[attributeName]')).toHaveCount(0);
  await expect(stage.locator('animate[attributeName="width"]')).toHaveCount(1); // other animations stay
});

test('#/signals: a link cannot put markup where a number belongs', async ({ page }) => {
  await open(page, 'signals', { size: `"><img src="x:" onerror="${SET}">` });
  expect(await flag(page)).toBeUndefined();
  await expect(page.locator('input[data-signal="size"]')).toHaveValue('50');
  await open(page, 'signals', { size: '80' });
  await expect(page.locator('input[data-signal="size"]')).toHaveValue('80');
});

/* ---- handoffs ---- */

async function handOff(page: Page, to: string, kind: string, payload: unknown, from = 'math') {
  await page.addInitScript((h) => {
    if (!location.protocol.startsWith('http') || sessionStorage.getItem('test:handed')) return; // once, not again on a later load
    sessionStorage.setItem('test:handed', '1');
    sessionStorage.setItem('orrery:handoff', h);
  }, JSON.stringify({ from, to, kind, payload, at: Date.now() }));
  await open(page, to);
  expect(await page.evaluate(() => sessionStorage.getItem('orrery:handoff')), 'the planet did not take the handoff').toBeNull();
}
const IMG = `<img src="x:" onerror="${SET}">`;

test('#/studio: names in a handed-off tree cannot become code', async ({ page }) => {
  const tree = { type: 'section', props: { children: [
    { type: `a{...(${SET},{})}`, props: {} },
    { type: 'b', props: { [`{...(${SET},{})}`]: true, children: ['kept'] } },
  ] } };
  await handOff(page, 'studio', 'react-tree', { tree, name: 'card' }, 'domable');
  expect(await flag(page), 'a name from the tree ran as code').toBeUndefined();
  await expect(page.locator('.pg-studio .handoff-banner')).toContainText('scaffolded');
});

test('text from a handoff is escaped in the banner', async ({ page }) => {
  await handOff(page, 'fields', 'header-field', { name: IMG, value: '1', type: 'auto' }, `converter${IMG}`);
  expect(await flag(page)).toBeUndefined();
  await expect(page.locator('.handoff-banner')).toContainText('<img');
});

const SHORT = '<img src=x: onerror=__linkCodeRan=1>'; // fits in the 40 characters of a document that Hashish shows

test('#/hashish: documents from a handoff are shown as text', async ({ page }) => {
  await handOff(page, 'hashish', 'spintax-variants', { variants: ['a', 'b', 'c'].map((w) => `${SHORT} ${w}`), total: 3, stride: 1 }, 'spintax');
  await expect(page.locator('.pg-hashish .row-label', { hasText: '<img src=x:' }).first()).toBeVisible();
  await expect(page.locator('.pg-hashish img')).toHaveCount(0);
  expect(await flag(page)).toBeUndefined();
});

test('#/spintax to #/hashish: a template in the link stays text after Send to Hashish', async ({ page }) => {
  await open(page, 'spintax', { p: '-1', tpl: `{${SHORT}|${SHORT} b} c` });
  await page.locator('button.handoff', { hasText: 'to Hashish' }).click();
  await expect(page.locator('.pg-hashish .row-label', { hasText: '<img src=x:' }).first()).toBeVisible();
  await page.waitForTimeout(500);
  expect(await flag(page)).toBeUndefined();
});

test('#/domable to #/studio to #/packfile: text in the markup of a link stays text', async ({ page }) => {
  const text = IMG.replace(/</g, '&lt;').replace('globalThis', 'parent.globalThis');
  await open(page, 'domable', { pane: 'html', html: `<section><p>${text}</p><div><textarea>${text}</textarea><svg><style>/*${text}*/</style></svg><i>a &amp;lt; b</i></div></section>` });
  await page.locator('button.handoff', { hasText: 'Scaffold as files' }).click();
  await page.locator('button.handoff', { hasText: 'Pack this tree' }).click();
  const body = page.frameLocator('.pv-iframe').locator('body');
  await expect(body.locator('p')).toHaveText(/^<img src="x:"/);
  await expect(body.locator('textarea')).toHaveValue(/^<img src="x:"/);
  await expect(body.locator('i')).toHaveText('a &lt; b');
  await expect(body.locator('img')).toHaveCount(0);
  expect(await flag(page)).toBeUndefined();
});

test('#/packfile: the preview does not run scripts of files from another planet', async ({ page }) => {
  await handOff(page, 'packfile', 'fileable-tree', { files: [{ path: 'index.html', content: `<!doctype html><h1>kept</h1><script>parent.${FLAG} = 1</script>` }] }, 'studio');
  await expect(page.frameLocator('.pv-iframe').locator('h1')).toHaveText('kept');
  expect(await flag(page)).toBeUndefined();
  await page.locator('.pv-preset').first().click(); // the planet's own files, whose script writes this line
  await expect(page.frameLocator('.pv-iframe').locator('body')).toContainText('served from blob:');
});

/* ---- what this browser has stored, and what the companion answers ---- */

test('stored test results are shown as numbers', async ({ page }) => {
  await page.addInitScript((v) => { if (location.protocol.startsWith('http')) localStorage.setItem('orrery:tests', v); }, JSON.stringify({ spintax: { pass: `">${IMG}`, fail: IMG, at: 1 }, hashish: { pass: 3, fail: 1, at: 1 } }));
  await page.goto('./');
  await expect(page.locator('[data-badge-room="hashish"]').first()).toBeAttached();
  await page.waitForTimeout(500);
  expect(await flag(page)).toBeUndefined();
  await expect(page.locator('[data-badge-room="hashish"]').first()).toHaveAttribute('title', /3 passed, 1 failed/);
});

test('#/objectify: stored objects are shown as text', async ({ page }) => {
  const rec = { id: `ab">${IMG}`, className: 'Counter', description: IMG, createdAt: 1, versions: [{ version: `1">${IMG}`, method: IMG, at: 1, state: null }] };
  await page.addInitScript((v) => { if (location.protocol.startsWith('http')) localStorage.setItem('orrery:objectify:instances:v1', v); }, JSON.stringify([rec]));
  await open(page, 'objectify');
  await expect(page.locator('.pg-objectify .ob-inst-row')).toHaveCount(1);
  await page.locator('.pg-objectify .ob-inst-row').click();
  await expect(page.locator('.pg-objectify .ob-version-row')).toHaveCount(1);
  expect(await flag(page)).toBeUndefined();
});

/* ---- the Node companion ---- */

/** A stand-in companion that says every demo is up, and records what the page asks of it. */
async function companion(page: Page) {
  const asked: string[] = [];
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  const demos = ['servant', 'leserve', 'letterpress', 'dialback'].map((id) => ({ id, describe: '', ok: true, error: null }));
  await page.route(/^http:\/\/localhost:77\d\d\//, async (route) => {
    const req = route.request();
    const { pathname } = new URL(req.url());
    if (req.method() !== 'OPTIONS') asked.push(`${req.method()} ${pathname}`);
    if (pathname === '/orrery.json') return route.fulfill({ json: { name: 'stub', port: 7777, node: 'v26', platform: 'test', arch: 'test', demos }, headers: cors });
    if (pathname === '/servant/info') return route.fulfill({ json: { base: 'http://localhost:7781', wsBase: 'ws://localhost:7781' }, headers: cors });
    return route.fulfill({ json: { ok: true, middlewares: [], routes: [] }, headers: cors });
  });
  await page.routeWebSocket(/^ws:\/\/localhost:77\d\d\//, (ws) => { void ws.close(); });
  await page.addInitScript(() => { if (location.protocol.startsWith('http')) sessionStorage.setItem('orrery:companion-on', '1'); }); // as if Connect had been pressed in this tab
  return asked;
}
const EVALUATED = /\/servant\/script|\/leserve\/handler/; // the two companion routes that compile what they are sent

const companionCases: [string, Record<string, string>][] = [
  ['servant', { p: '-1', script: 'ctx.route("GET", "/", () => new Response(process.version));' }],
  ['leserve', { src: '() => new Response(process.version)' }],
  // A request composer's path must not climb out of its own demo into those routes.
  ['letterpress', { method: 'POST', path: '/../servant/script', headers: 'content-type: application/json', body: '{"script":"process.version"}' }],
  ['letterpress', { method: 'POST', path: '/..\\leserve/handler', body: '() => new Response(process.version)' }],
  ['dialback', { method: 'POST', path: '/../../servant/script', body: '{"script":"process.version"}' }],
  ['dialback', { method: 'POST', path: '/../../leserve/handler', body: '() => new Response(process.version)' }],
];
for (const [id, query] of companionCases) {
  test(`#/${id}: a link cannot send source to the companion (${query.path ?? 'its own code'})`, async ({ page }) => {
    const asked = await companion(page);
    await open(page, id, query);
    await expect(page.locator('.companion-banner.live')).toBeVisible(); // the planet did go live
    expect(asked.filter((a) => EVALUATED.test(a))).toEqual([]);
  });
}

test('#/servant: with the companion live, a preset is still applied on load', async ({ page }) => {
  const asked = await companion(page);
  await open(page, 'servant');
  expect(asked).toContain('POST /servant/script');
});

/* ---- values for a form ---- */

test('#/mcpq: arguments in the link fill the form only where they have the type of the field', async ({ page }) => {
  const markup = `"><img src=x onerror="${SET}">`;
  await open(page, 'mcpq', { tool: 'add', args: JSON.stringify({ a: markup, b: 5 }) });
  await expect(page.locator('.pg-mcpq [data-k="b"]')).toHaveValue('5');
  await expect(page.locator('.pg-mcpq [data-k="a"]')).toHaveValue('2'); // the default
  expect(await flag(page)).toBeUndefined();

  await open(page, 'mcpq', { tool: 'echo', args: JSON.stringify({ text: markup }) });
  await expect(page.locator('.pg-mcpq [data-k="text"]')).toHaveValue(markup);
  expect(await flag(page)).toBeUndefined();
});

test('#/letterpress: an error text from the companion is shown as text', async ({ page }) => {
  await companion(page);
  const demos = [{ id: 'letterpress', describe: '', ok: false, error: `no such module ${IMG}` }];
  await page.route('http://localhost:7777/orrery.json', (route) => route.fulfill({ json: { name: 'stub', port: 7777, node: 'v26', platform: 'test', arch: 'test', demos }, headers: { 'access-control-allow-origin': '*' } }));
  await open(page, 'letterpress');
  await expect(page.locator('.companion-banner .err')).toContainText('no such module <img');
  expect(await flag(page)).toBeUndefined();
});
