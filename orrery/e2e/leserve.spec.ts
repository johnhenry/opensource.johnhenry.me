import { test, expect, type Page } from '@playwright/test';

/** Leserve Wire. The in-page cases need no companion; the last one connects to it, as if Connect had been pressed. */
test.use({ serviceWorkers: 'block' });

const status = (page: Page) => page.locator('.pg-leserve #status-line .lsv-code');
const body = (page: Page) => page.locator('.pg-leserve #resp-body');

async function open(page: Page) {
  await page.goto('./#/leserve');
  await expect(status(page)).toHaveText('200', { timeout: 30_000 });
}
const preset = (page: Page, id: string) => page.locator('.pg-leserve #preset').selectOption(id);

test('a throwing handler shows the 500 that serve() would send', async ({ page }) => {
  await open(page);
  await preset(page, 'throws');
  await expect(status(page)).toHaveText('500');
  await expect(body(page)).toHaveText('Internal Server Error');
});

test('a preset chosen while another is still streaming replaces it', async ({ page }) => {
  await open(page);
  await preset(page, 'streaming');
  await expect(body(page)).toContainText('tick 0');
  await preset(page, 'helpers');
  await expect(status(page)).toHaveText('404');
  await expect(body(page)).toContainText('Nothing at /missing');
  await page.waitForTimeout(2000);
  await expect(body(page)).not.toContainText('tick');
});

test('auth, body limit and trailers presets', async ({ page }) => {
  await open(page);
  await preset(page, 'keys');
  await expect(body(page)).toContainText('{"ok":true}');
  await preset(page, 'limit');
  await expect(status(page)).toHaveText('413');
  await expect(body(page)).toHaveText('Payload too large');
  await preset(page, 'trailers');
  await expect(page.locator('.pg-leserve #resp-headers')).toContainText('(trailer) x-byte-count: 5');
});

test('with the companion, the WebSocket panel echoes', async ({ page }) => {
  await page.addInitScript(() => { if (location.protocol.startsWith('http')) sessionStorage.setItem('orrery:companion-on', '1'); });
  await open(page);
  await page.locator('#ws-connect').click();
  await expect(page.locator('#ws-log')).toContainText('open');
  await page.locator('#ws-send').click();
  await expect(page.locator('#ws-log')).toContainText('< echo: hello');
});
