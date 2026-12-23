import { test, expect, type Page } from '@playwright/test';

/** Letterpress Press, running in the page (no companion). */
test.use({ serviceWorkers: 'block' });

const status = (page: Page) => page.locator('.pg-letterpress #lp-response-status');
const NOTICE = '.link-code-notice';
const FLAG = '__linkCodeRan';
const SRC = `globalThis.${FLAG} = 1; const router = createRouter(); router.endpoint\`GET /notes\`(() => new Response('from the link')); return router;`;

async function open(page: Page, query: Record<string, string> = {}) {
  const q = new URLSearchParams(query).toString();
  await page.goto(`./#/letterpress${q ? `?${q}` : ''}`);
  await expect(page.locator('#lp-source')).toBeVisible({ timeout: 30_000 });
}

test('router source in a link waits for Run', async ({ page }) => {
  await open(page, { src: SRC });
  await expect(page.locator(NOTICE)).toBeVisible();
  await page.locator('#lp-send').click();
  await page.locator('.lp-examples .chip').first().click();
  await page.locator('#lp-source').press('End');
  await page.locator('#lp-source').pressSequentially(' ');
  expect(await page.evaluate((k) => (globalThis as Record<string, unknown>)[k], FLAG)).toBeUndefined();
  await page.locator(`${NOTICE} button`).click();
  await expect(page.locator('#lp-response-body')).toHaveText('from the link');
  await expect(page.locator(NOTICE)).toHaveCount(0);
});

test('an edited router is kept in the link', async ({ page }) => {
  await open(page);
  await expect(status(page)).toContainText('200');
  await page.locator('#lp-source').press('End');
  await page.locator('#lp-source').pressSequentially('\n// edited');
  await expect.poll(() => page.url()).toContain('src=');
});

test('a header typed without a space, and HEAD', async ({ page }) => {
  await open(page, { preset: 'wildcard', path: '/admin', headers: 'Authorization:Bearer x' });
  await expect(status(page)).toContainText('200');
  await page.locator('#lp-method').selectOption('HEAD');
  await expect(status(page)).toContainText('404');
});

test('paths handed over by Spintax can be sent', async ({ page }) => {
  await page.addInitScript(() => {
    if (!location.protocol.startsWith('http') || sessionStorage.getItem('test:handed')) return;
    sessionStorage.setItem('test:handed', '1');
    sessionStorage.setItem('orrery:handoff', JSON.stringify({ from: 'spintax', to: 'letterpress', kind: 'spintax-fuzz-paths', at: Date.now(),
      payload: { template: 't', requests: [{ method: 'GET', path: '/notes/2' }, { method: 'GET', path: '/notes/99' }] } }));
  });
  await open(page);
  await expect(page.locator('#lp-handoff .handoff-banner')).toContainText('2 request paths');
  await expect(page.locator('#lp-path')).toHaveValue('/notes/2');
  await expect(status(page)).toContainText('200');
  await page.locator('#lp-handoff .chip', { hasText: '/notes/99' }).click();
  await expect(status(page)).toContainText('404');
});
