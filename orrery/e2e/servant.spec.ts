import { test, expect, type Page } from '@playwright/test';

/** Servant Hall's in-page stand-in: routing, errors, ctx and the WebSocket handshake behave as servant's do. */
test.use({ serviceWorkers: 'block' });

async function preset(page: Page, name: string) {
  await page.goto('./#/servant');
  await page.getByRole('button', { name, exact: true }).click();
  await expect(page.locator('#sv-status')).toContainText('✓ compiled');
}

async function get(page: Page, path: string, status: number, body: string) {
  await page.locator('#sv-path').fill(path);
  await page.locator('#sv-send').click();
  await expect(page.locator('#sv-resp-status')).toHaveText(String(status));
  await expect(page.locator('#sv-resp-body')).toHaveText(body);
}

test('the default state compiles and has no link notice', async ({ page }) => {
  await page.goto('./#/servant');
  await expect(page.locator('#sv-status')).toContainText('✓ compiled');
  await expect(page.locator('.link-code-notice')).toHaveCount(0);
});

test('a tagged error keeps its status and message, any other is a bare 500', async ({ page }) => {
  await preset(page, 'Errors and status');
  await get(page, '/too-big', 413, 'Payload too large: the limit is 1 MB');
  await get(page, '/boom', 500, 'Internal Server Error');
});

test('middleware and routes share ctx', async ({ page }) => {
  await preset(page, 'Request context');
  await get(page, '/', 200, 'Hello, anonymous from 127.0.0.1. Add an x-user header and send again.');
});

test('route paths are URLPattern pathnames', async ({ page }) => {
  await preset(page, 'URLPattern routes');
  await get(page, '/files/a/b.txt', 200, 'file: a/b.txt');
  await get(page, '/user/42', 200, 'user number 42');
  await get(page, '/user/bob', 404, 'No route for GET /user/bob in the current script.');
});

test('the WebSocket handler can read the Origin and refuse it', async ({ page }) => {
  await preset(page, 'WebSocket Origin check');
  await page.locator('#sv-ws-connect').click();
  await expect(page.locator('#sv-ws-log')).toContainText('welcome, http://localhost:');
  await page.locator('#sv-ws-msg').fill('hi');
  await page.locator('#sv-ws-send').click();
  await expect(page.locator('#sv-ws-log')).toContainText('echo: hi');
  await page.locator('#sv-ws-disconnect').click();

  const script = await page.locator('#sv-script').inputValue();
  await page.locator('#sv-script').fill(script.replace('localhost|', 'nowhere|'));
  await page.locator('#sv-apply').click();
  await page.locator('#sv-ws-connect').click();
  await expect(page.locator('#sv-ws-log')).toContainText('closed by the handler: 1008 origin not allowed');
  await expect(page.locator('#sv-ws-connect')).toBeEnabled();
});
