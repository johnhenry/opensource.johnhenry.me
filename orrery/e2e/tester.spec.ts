import { test, expect } from '@playwright/test';

test('every suite passes, and the escaping demo has no SKIP directive', async ({ page }) => {
  test.setTimeout(150_000); // every suite, typed out line by line
  await page.goto('/#/tester');
  const done = await page.waitForFunction(() => (window as any).__ORRERY_TESTER_DONE__, null, { timeout: 90_000 });
  const result: any = await done.jsonValue();
  const tap = await page.locator('.pg-tester .term').first().innerText();
  expect(tap.split('\n').filter((l) => l.startsWith('not ok'))).toEqual([]);
  expect(result.fail).toBe(0);
  for (const id of ['unwrap', 'svgvs', 'constrain', 'mport', 'workbench', 'trio', 'notebook', 'switchboard']) {
    expect(result.suites.find((s: any) => s.id === id)?.pass, id).toBeGreaterThan(0);
  }
  expect(tap).toContain('ok 1 - a \\# in a message is escaped');
});

test('the custom test runs in a Worker, and a loop is stopped', async ({ page }) => {
  await page.goto('/#/tester');
  const run = page.locator('[data-action="run-custom"]');
  const status = page.locator('#tester-custom-status');
  await run.click();
  await expect(status).toContainText('2 pass · 0 fail');
  for (const [label, expected] of [
    ['a deliberately failing test', '1 pass · 2 fail'],
    ['deepequal vs deepdeepequal', '3 pass · 0 fail'],
    ['async throws', '2 pass · 0 fail'],
    ['custom assertion', '1 pass · 1 fail'],
    ['subtestfail', '1 pass · 0 fail'],
    ['unique', '1 pass · 0 fail'],
  ]) {
    await page.locator('#tester-preset').selectOption({ label });
    await run.click();
    await expect(status, label).toContainText(expected);
  }
  await page.locator('#tester-custom-input').fill('while (true) {}');
  await run.click();
  await expect(status).toHaveText('stopped after 5 s', { timeout: 15_000 });
  await expect(run).toBeEnabled();
});

test('a link filters the suite, also while the Tester is open', async ({ page }) => {
  await page.goto('/#/tester?filterId=svgvs');
  await page.waitForFunction(() => (window as any).__ORRERY_TESTER_DONE__?.suites.map((s: any) => s.id).join() === 'svgvs');
  await page.evaluate(() => { location.hash = '#/tester?filterId=mport&autorun=true'; });
  await page.waitForFunction(() => (window as any).__ORRERY_TESTER_DONE__?.suites.map((s: any) => s.id).join() === 'mport');
});

test('variants handed over by Spintax wait in the editor for Run', async ({ page }) => {
  await page.goto('/#/tester?filterId=svgvs');
  await page.evaluate(() => {
    sessionStorage.clear();
    location.hash = '#/';
  });
  await page.waitForURL(/#\/$/); // the hash change is a navigation of its own: let it finish before starting the next
  await page.goto('/#/spintax');
  await page.getByRole('button', { name: /tester/i }).first().click();
  await expect(page.locator('#tester-custom-input')).toHaveValue(/const variants = \[/);
  await expect(page.locator('#tester-custom-status')).toHaveText('');
  await page.locator('[data-action="run-custom"]').click();
  await expect(page.locator('#tester-custom-status')).toContainText(' pass · 0 fail');
});
