import { test, expect, type Page } from '@playwright/test';

/**
 * Browsermesh Swarm planet (#/mesh): two tabs of one browser context find each other (BroadcastChannel), and a signed chat message
 * crosses between them. Receivers verify it with PodIdentity.verify(publicKey, signature, data) -- the WebCrypto argument order
 * browsermesh-primitives 0.2.0 made mandatory (the old order throws) -- so a message tampered with after signing is rejected.
 */

function watch(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  return errors;
}
const mine = (errors: string[]) => errors.filter((e) => !/favicon|manifest|apple-touch|downloadable font/i.test(e));

test('two tabs: signed chat verifies across tabs, a tampered message is rejected', async ({ context }) => {
  const a = await context.newPage();
  const errsA = watch(a);
  await a.goto('./#/mesh');
  await expect(a.locator('[data-r=pcount]')).toContainText('peer', { timeout: 20_000 });

  const b = await context.newPage();
  const errsB = watch(b);
  await b.goto('./#/mesh');
  await expect(b.locator('[data-r=pcount]')).toContainText('peer', { timeout: 20_000 });

  const text = `hello-${Date.now() % 100000}`;
  await a.fill('[data-r=chatin]', text);
  await a.click('form[data-r=chatform] button[type=submit]');
  // B shows A's message with a verified signature.
  await expect(b.locator('[data-r=chat]')).toContainText(text, { timeout: 20_000 });
  await expect(b.locator('[data-r=chat]')).toContainText('Ed25519 verified');

  // A signs a message, alters its text after signing, sends it: B rejects the signature.
  await a.click('[data-r=tamper]');
  await expect(b.locator('[data-r=chat]')).toContainText('Ed25519 signature invalid', { timeout: 20_000 });
  await expect(b.locator('[data-r=chatstat]')).toContainText('1 rejected');

  expect(mine(errsA), mine(errsA).join('\n')).toEqual([]);
  expect(mine(errsB), mine(errsB).join('\n')).toEqual([]);
});

test('a stroke that claims another pod as its author is not applied', async ({ page }) => {
  await page.goto('./#/mesh?vp=0');
  await expect(page.locator('[data-r=meta]')).toContainText('booted as', { timeout: 30_000 });
  const victim = (await page.locator('[data-r=fp]').innerText()).replaceAll('·', '');
  // Anyone on the channel can post any `from`. Send a live stroke and a full-state register that both name this pod as author.
  await page.evaluate((id) => {
    const frame = (from: string, payload: unknown) => {
      const body = new TextEncoder().encode(JSON.stringify({ from, payload }));
      const bytes = new Uint8Array(5 + body.length);
      bytes[0] = 0xa7; // MESH_TYPE.CRDT_SYNC
      new DataView(bytes.buffer).setUint32(1, body.length, false);
      bytes.set(body, 5);
      const payload64 = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      return { type: 'pod:message', from, to: '*', payload: payload64, ts: Date.now() };
    };
    const bc = new BroadcastChannel('orrery-browsermesh-swarm');
    bc.postMessage(frame(id, { k: 'px', key: '1,1', color: '#fff', ts: Date.now() }));
    bc.postMessage(frame('intruder', { k: 'full', pixels: { entries: { '2,2': { value: '#fff', timestamp: Date.now(), nodeId: id } } } }));
    bc.close();
  }, victim);
  // Both frames have arrived once the wire panel shows them.
  await expect(page.locator('[data-r=wire] .frame.in')).toHaveCount(2);
  await page.waitForTimeout(1000);
  await expect(page.locator('[data-r=pxstat]')).toContainText('0 cells');
});

test('strokes still reach a tab that reloads, and a page restored from the back/forward cache rejoins', async ({ context }) => {
  const a = await context.newPage();
  const errsA = watch(a);
  await a.goto('./#/mesh?vp=0');
  await expect(a.locator('[data-r=meta]')).toContainText('booted as', { timeout: 30_000 });
  const b = await context.newPage();
  await b.goto('./#/mesh?vp=0');
  await expect(b.locator('[data-r=pcount]')).toContainText('1 peer', { timeout: 20_000 });

  await a.locator('[data-r=canvas]').click({ position: { x: 20, y: 20 } });
  await expect(b.locator('[data-r=pxstat]')).toContainText('1 cells');
  // A reloads with an empty replica; B relays A's own stroke back to it.
  await a.reload();
  await expect(a.locator('[data-r=pxstat]')).toContainText('1 cells', { timeout: 30_000 });

  await a.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
  await expect(b.locator('[data-r=pcount]')).toContainText('0 peers');
  await a.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await expect(b.locator('[data-r=pcount]')).toContainText('1 peer', { timeout: 20_000 });
  await a.locator('[data-r=canvas]').click({ position: { x: 200, y: 200 } });
  await expect(b.locator('[data-r=pxstat]')).toContainText('2 cells');

  expect(mine(errsA), mine(errsA).join('\n')).toEqual([]);
});
