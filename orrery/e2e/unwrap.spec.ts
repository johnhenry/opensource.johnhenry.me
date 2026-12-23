import { test, expect, type Page } from '@playwright/test';

/**
 * Unwrap Decoder planet (#/unwrap): @johnhenry/unwrap opening a login link layer by layer, rebuilding it around an edit with a
 * fresh signature, and masking a log. Everything runs in the page.
 */

function watch(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  return errors;
}
/** Not counted: the favicon, fonts, and the probe for the optional Node companion. */
const mine = (errors: string[]) => errors.filter((e) => !/favicon|fonts\.g|ERR_FAILED|net::|Failed to load resource|orrery\.json|Not allowed to request resource|downloadable font/i.test(e));

async function open(page: Page, hash = '#/unwrap') {
  await page.goto('about:blank');
  await page.goto(`./${hash}`);
  await expect(page.locator('.pg-unwrap .uw-name').first()).toBeVisible();
}
const kinds = (page: Page) => page.locator('.uw-name').evaluateAll((b) => b.map((x) => (x as HTMLElement).dataset.kind));

test('a login link opens down to the token inside gzip', async ({ page }) => {
  const errors = watch(page);
  await open(page);
  expect((await kinds(page)).slice(0, 5)).toEqual(['url', 'base64', 'gzip', 'json', 'jwt']);
  await expect(page.locator('[data-title]')).toHaveText('JSON Web Token');
  await expect(page.locator('[data-out]')).toHaveText(await page.locator('[data-input]').inputValue());
  await expect(page.locator('[data-notes]')).toContainText('Unchanged');
  expect(mine(errors), mine(errors).join('\n')).toEqual([]);
});

test('an edit rebuilds the whole link and signs the token again', async ({ page }) => {
  await open(page);
  const editor = page.locator('[data-editor]');
  await editor.fill((await editor.inputValue()).replace('"viewer"', '"admin"'));
  await expect(page.locator('[data-notes]')).toContainText('Signature is valid (HS256)');
  await expect(page.locator('[data-out]')).toContainText('https://app.example.test/callback?state=');
  await page.locator('[data-use]').click();
  await expect(editor).toHaveValue(/"role": "admin"/);

  await editor.fill('{ not json');
  await expect(page.locator('[data-out]')).toHaveClass(/error/);
  await expect(page.locator('[data-use]')).toBeDisabled();
});

test('without a key the token comes back unsigned', async ({ page }) => {
  await open(page, '#/unwrap?sample=token');
  await expect(page.locator('[data-warnings]')).toContainText('Expired');
  await page.locator('[data-key]').fill('');
  const editor = page.locator('[data-editor]');
  await editor.fill((await editor.inputValue()).replace('grace', 'ada'));
  await expect(page.locator('[data-notes]')).toContainText('now unsigned');
});

/** Every example, with the layers it must open to. The first ten are the ones on unwrap.html, the library's own page. */
const EXAMPLES: Record<string, string[]> = {
  login: ['url', 'base64', 'gzip', 'json', 'jwt', 'url', 'uuid'],
  certificate: ['pem', 'cert'],
  log: ['text', 'date', 'ip', 'uuid', 'jwt', 'url'],
  curl: ['curl', 'url', 'auth', 'jwt', 'url', 'json', 'date'],
  protobuf: ['base64', 'protobuf'],
  cron: ['cron'],
  hidden: ['text'],
  saml: ['url', 'base64', 'deflate', 'saml'],
  stack: ['stacktrace'],
  colour: ['color'],
  token: ['jwt'],
  several: ['list', 'uuid', 'ulid', 'timestamp'],
};

test('every example opens to its layers', async ({ page }) => {
  const errors = watch(page);
  await open(page);
  expect(await page.locator('[data-sample]').evaluateAll((b) => b.map((x) => (x as HTMLElement).dataset.sample))).toEqual(Object.keys(EXAMPLES));
  for (const [id, layers] of Object.entries(EXAMPLES)) {
    await page.locator(`[data-sample="${id}"]`).click();
    await expect.poll(() => kinds(page), { message: id }).toEqual(layers);
    // Unedited, a layer that can be edited wraps back up to the very same string.
    if (await page.locator('[data-edit]').isVisible()) await expect(page.locator('[data-notes]'), id).toContainText('Unchanged');
  }
  expect(mine(errors), mine(errors).join('\n')).toEqual([]);
});

test('it starts on the layer that matters, and offers only what applies to it', async ({ page }) => {
  await open(page);
  await expect(page.locator('[data-key-row]')).toBeVisible();
  for (const [id, title] of [['certificate', 'X.509 certificate'], ['saml', 'SAML'], ['protobuf', 'Protocol Buffers'], ['colour', 'Colour']]) {
    await page.locator(`[data-sample="${id}"]`).click();
    await expect(page.locator('[data-title]')).toContainText(title);
    await expect(page.locator('[data-key-row]')).toBeHidden();
  }
  await page.locator('[data-sample="certificate"]').click();
  await expect(page.locator('[data-title]')).toContainText('X.509');
  await expect(page.locator('[data-edit]')).toBeHidden();
  await expect(page.locator('[data-notes]')).toContainText('can be read but not edited');
  await expect(page.locator('[data-out]')).toBeHidden();
});

test('a compressed layer shows what came out of it, not an empty box', async ({ page }) => {
  await open(page);
  for (const [id, kind, text] of [['login', 'gzip', '"return_to":"/orders/118"'], ['saml', 'deflate', '<samlp:AuthnRequest']]) {
    await page.locator(`[data-sample="${id}"]`).click();
    await page.locator(`.uw-name[data-kind="${kind}"]`).click();
    await expect(page.locator('[data-raw]')).toContainText(text);
    await expect(page.locator('[data-edit]')).toBeHidden();
  }
});

test('the protobuf example uses its schema, and the next example does not', async ({ page }) => {
  await open(page, '#/unwrap?sample=protobuf');
  await expect(page.locator('[data-schema]')).toBeVisible();
  await expect(page.locator('[data-detail]')).toContainText('PAID');
  await page.locator('[data-sample="cron"]').click();
  await expect(page.locator('.uw-name[data-kind="cron"]')).toBeVisible();
  await expect(page.locator('[data-schema]')).toBeHidden();
  await page.locator('[data-input]').fill('CglvcmRfODgxMjMQARoFQS0xMTgaBUItMjA3');
  await page.locator('.uw-name[data-kind="protobuf"]').click();
  await expect(page.locator('[data-detail]')).not.toContainText('PAID');
});

test('samples are deep-linked; pasted text never reaches the URL', async ({ page }) => {
  await open(page);
  await page.locator('[data-sample="cron"]').click();
  await expect(page).toHaveURL(/sample=cron/);
  await page.reload();
  await expect(page.locator('.uw-name[data-kind="cron"]')).toBeVisible();

  await page.locator('[data-input]').fill('password=zebra-private-7');
  await expect(page.locator('.uw-name[data-kind="cron"]')).toHaveCount(0);
  await expect(page).not.toHaveURL(/sample=/);
  expect(page.url()).not.toContain('zebra');
});

test('another reading can be chosen, and markup in a value stays text', async ({ page }) => {
  await open(page);
  await page.locator('[data-input]').fill('1700000000');
  await expect(page.locator('.uw-name[data-kind="timestamp"]')).toBeVisible();
  await page.locator('[data-as="number"]').click();
  await expect(page.locator('.uw-name[data-kind="number"]')).toBeVisible();

  await page.locator('[data-input]').fill('{"a":"<img src=x onerror=window.pwned=1>"}');
  await expect(page.locator('.uw-name[data-kind="json"]')).toBeVisible();
  expect(await page.locator('.pg-unwrap img').count()).toBe(0);
  expect(await page.evaluate(() => (window as unknown as { pwned?: number }).pwned)).toBeUndefined();
});

test('the log is masked in every layer and reported by line', async ({ page }) => {
  await open(page);
  const safe = page.locator('[data-safe]'), report = page.locator('[data-report]');
  await expect(safe).toContainText('REDACTED-DB-PASSWORD-1');
  await expect(safe).not.toContainText('hunter2');
  await expect(safe).toContainText('ada@example.test');
  const packed = (await safe.textContent())!.match(/state=(\S+)/)![1];
  expect(JSON.parse(atob(packed)).password).toBe('REDACTED-DB-PASSWORD-1');
  await expect(report).toContainText('lines 2, 3');
  await expect(report).toContainText('Expired');
  await expect(report).not.toContainText('hunter2');
  await page.locator('[data-personal]').check();
  await expect(safe).not.toContainText('ada@example.test');
});

test('it fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await open(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('the demo key and the sample schema are not applied to pasted text', async ({ page }) => {
  await open(page, '#/unwrap?sample=token');
  const pasted = await page.locator('[data-input]').inputValue();
  await expect(page.locator('[data-key]')).toHaveValue('orrery-demo-key');
  // Emptied first, so that the tree seen afterwards is the one read from the pasted text.
  const paste = async (value: string) => {
    await page.locator('[data-input]').fill('');
    await expect(page.locator('.uw-name')).toHaveCount(0);
    await page.locator('[data-input]').fill(value);
    await expect(page.locator('.uw-name').first()).toBeVisible();
  };
  await paste(`${pasted} `);
  await expect(page.locator('[data-notes]')).toContainText('Unchanged');
  await expect(page.locator('[data-key]')).toHaveValue('');
  await expect(page.locator('[data-check-key]')).toHaveValue('');
  const editor = page.locator('[data-editor]');
  await editor.fill((await editor.inputValue()).replace('grace', 'ada'));
  await expect(page.locator('[data-notes]')).toContainText('now unsigned');

  await page.locator('[data-sample="protobuf"]').click();
  await expect(page.locator('[data-schema]')).toBeVisible();
  await paste('CglvcmRfODgxMjMQARoFQS0xMTgaBUItMjA3');
  await expect(page.locator('[data-schema]')).toBeHidden();
  await page.locator('.uw-name[data-kind="protobuf"]').click();
  await expect(page.locator('[data-detail]')).not.toContainText('PAID');
});

test('signature, certificate and hash checks, and a value set by path', async ({ page }) => {
  const errors = watch(page);
  await open(page, '#/unwrap?sample=token');
  await page.locator('[data-check-sig]').click();
  await expect(page.locator('[data-verdict]')).toContainText('Signature is valid (HS256)');
  await page.locator('[data-check-key]').fill('another-secret');
  await page.locator('[data-check-sig]').click();
  await expect(page.locator('[data-verdict]')).toContainText('does not match');

  await page.locator('[data-sample="certificate"]').click();
  await expect(page.locator('[data-title]')).toContainText('X.509');
  await page.locator('[data-host]').fill('www.example.test');
  await page.locator('[data-check-chain]').click();
  await expect(page.locator('[data-verdict]')).toContainText('www.example.test is covered');

  await page.locator('[data-sample="cron"]').click();
  await expect(page.locator('[data-title]')).toContainText(/cron/i);
  await page.locator('[data-hash-box] summary').click();
  await page.locator('[data-hash]').fill('0'.repeat(64));
  await page.locator('[data-check-hash]').click();
  await expect(page.locator('[data-hash-result]')).toContainText('does not match');

  await page.locator('[data-sample="login"]').click();
  await expect(page.locator('.uw-name[data-kind="jwt"]')).toBeVisible();
  await page.locator('[data-set]').click();
  await expect(page.locator('[data-notes]')).toContainText('Changed $.role');
  await page.locator('[data-use]').click();
  await expect(page.locator('[data-editor]')).toHaveValue(/"role": "admin"/);
  expect(mine(errors), mine(errors).join('\n')).toEqual([]);
});

test('the tree as text and JSON, two values compared, and your own format', async ({ page }) => {
  const errors = watch(page);
  await open(page);
  await expect(page.locator('[data-diff]')).toContainText('$.payload.role');
  await page.locator('[data-view] summary').click();
  await expect(page.locator('[data-view-out]')).toContainText('JSON Web Token');
  await page.locator('[data-format="json"]').click();
  await expect(page.locator('[data-view-out]')).toContainText('"kind": "url"');

  await page.locator('[data-example]').click();
  await expect(page.locator('[data-ext-stat]')).toContainText('1 format');
  await expect(page.locator('.uw-name[data-kind="custom"]')).toContainText('Order ID');
  await page.locator('[data-proto]').fill('message {');
  await page.locator('[data-apply]').click();
  await expect(page.locator('[data-ext-stat]')).toContainText('.proto');
  expect(mine(errors), mine(errors).join('\n')).toEqual([]);
});

test('a HAR file is listed by request, and strict masks what could not be identified', async ({ page }) => {
  await open(page);
  const safe = page.locator('[data-safe]'), report = page.locator('[data-report]');
  await expect(report).toContainText('Zq8vR2…');
  await page.locator('[data-strict]').check();
  await expect(safe).not.toContainText('Zq8vR2nXw7');
  await page.locator('[data-log-sample="har"]').click();
  await expect(report).toContainText('HAR file · 2 requests');
  await expect(report).toContainText('request 1');
  await expect(safe).not.toContainText('hunter2');
  await expect(safe).not.toContainText('s3cr3tSessionValue91');
});
