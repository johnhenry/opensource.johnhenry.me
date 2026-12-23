import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block' }); // so page.route() sees the request in WebKit too

test('#/converter: "send it" leaves credential headers out', async ({ page }) => {
  let sent: Record<string, string> | undefined;
  await page.route('https://httpbin.org/**', async (route) => {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    sent = await route.request().allHeaders();
    return route.fulfill({ json: { ok: true }, headers: cors });
  });

  await page.goto('./#/converter');
  await page.locator('[data-preset="jsonPost"]').click();
  await expect(page.locator('[data-out="curl"]')).toContainText('Bearer');
  await page.locator('[data-send]').click();

  await expect(page.locator('[data-send-status]')).toContainText('not sent: authorization');
  expect(sent?.['content-type']).toBe('application/json');
  expect(sent?.authorization).toBeUndefined();
});
