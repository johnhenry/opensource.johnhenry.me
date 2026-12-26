// /temporals/concepts/: what the settings change, with a pointer, with the keyboard, from a link, and on a phone.
import { expect, test } from '@playwright/test';

const PAGE = '/temporals/concepts/';
const NAMES = ['rrule', 'intervals', 'meeting', 'anchor', 'backoff'];
const box = (page, name) => page.locator(`.tc[data-concept="${name}"]`);
const says = (page, name) => box(page, name).getByRole('status');

async function open(page, query = '') {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(PAGE + query);
  await expect(page.locator('.tc[data-ready]')).toHaveCount(NAMES.length);
  return errors;
}

test('the drawings are there without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(PAGE);
  await expect(says(page, 'rrule')).toContainText('Tue, Jan 13, 2026; Tue, Feb 10, 2026; Tue, Mar 10, 2026');
  for (const name of NAMES) await expect(box(page, name).locator('.tc-figure')).toBeVisible();
  await context.close();
});

test('the browser draws what the build drew', async ({ page, request }) => {
  const built = await (await request.get(PAGE)).text();
  const errors = await open(page);
  for (const name of NAMES) {
    const [now, before] = await box(page, name).evaluate((el, html) => {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      return [el, doc.querySelector(`[data-concept="${el.dataset.concept}"]`)].map((e) => ['.tc-form', '.tc-say', '.tc-out'].map((part) => e.querySelector(part).textContent));
    }, built);
    expect(now, name).toEqual(before);
  }
  expect(errors).toEqual([]);
});

test('settings change the result and go into the address; reset takes them out', async ({ page }) => {
  await open(page, '?other=1#two-intervals');
  const rule = box(page, 'rrule');
  await rule.getByLabel('Of those, keep').selectOption('-1');
  await rule.getByRole('checkbox', { name: 'FR' }).check();
  await rule.getByRole('checkbox', { name: 'TU' }).uncheck();
  await expect(says(page, 'rrule')).toContainText('Fri, Jan 30, 2026; Fri, Feb 27, 2026; Fri, Mar 27, 2026');
  await expect(rule.locator('.tc-code')).toContainText('FREQ=MONTHLY;BYDAY=FR;BYSETPOS=-1;COUNT=3');
  await expect(page).toHaveURL(/\?other=1&rrule\.days=FR&rrule\.pick=-1#two-intervals$/);
  await page.reload();
  await expect(says(page, 'rrule')).toContainText('Fri, Jan 30, 2026');
  await rule.getByRole('button', { name: 'Reset' }).click();
  await expect(says(page, 'rrule')).toContainText('Tue, Jan 13, 2026');
  await expect(page).toHaveURL(/\?other=1#two-intervals$/);
});

test('the order of the settings in the address does not depend on the order of the clicks', async ({ page }) => {
  await open(page, '?other=1');
  const rule = box(page, 'rrule');
  // Each change waits until the address has the one before it.
  await box(page, 'backoff').getByLabel('Jitter').selectOption('none');
  await expect(page).toHaveURL(/\?other=1&backoff\.jitter=none$/);
  await rule.getByLabel('Of those, keep').selectOption('-1');
  await expect(page).toHaveURL(/\?other=1&rrule\.pick=-1&backoff\.jitter=none$/);
  await rule.getByRole('checkbox', { name: 'FR' }).check();
  await expect(page).toHaveURL(/\?other=1&rrule\.days=TU%2CFR&rrule\.pick=-1&backoff\.jitter=none$/);
});

test('every relation button shows its relation', async ({ page }) => {
  await open(page);
  const buttons = box(page, 'intervals').locator('[data-relation]');
  await expect(buttons).toHaveCount(13);
  for (const button of await buttons.all()) {
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(says(page, 'intervals').locator('strong').first()).toHaveText(await button.textContent());
  }
  await expect(box(page, 'intervals').locator('[aria-pressed="true"]')).toHaveCount(1);
});

test('the keyboard changes a setting, and the focus stays where it is', async ({ page }) => {
  await open(page);
  const attempts = box(page, 'backoff').getByRole('slider', { name: 'Attempts' });
  await attempts.focus();
  for (const n of [8, 9, 10]) {
    await page.keyboard.press('ArrowRight');
    await expect(attempts).toHaveValue(String(n));
    await expect(attempts).toBeFocused();
  }
  await expect(box(page, 'backoff').locator('.tc-col')).toHaveCount(10);
  await expect(attempts).toHaveAttribute('aria-valuetext', '10');
  const relation = box(page, 'intervals').getByRole('button', { name: 'during', exact: true });
  await relation.focus();
  await page.keyboard.press('Enter');
  await expect(says(page, 'intervals')).toContainText('a.relation(b) is during');
  await expect(relation).toBeFocused();
});

test('a link sets only what fits, and none of its text gets onto the page', async ({ page }) => {
  const bad = '<img src=x onerror="window.hit=1">';
  const q = new URLSearchParams();
  for (const key of ['rrule.start', 'rrule.freq', 'rrule.days', 'rrule.count', 'meeting.zone1', 'meeting.minutes', 'anchor.unit', 'anchor.step', 'backoff.jitter', 'backoff.base', 'intervals.aFrom']) q.set(key, bad);
  q.set('anchor.count', '999');
  q.set('anchor.start', '2026-02-30');
  q.set('backoff.attempts', '4');
  const errors = await open(page, `?${q}`);
  await expect(box(page, 'backoff').locator('.tc-col')).toHaveCount(4);
  await expect(says(page, 'rrule')).toContainText('Tue, Jan 13, 2026; Tue, Feb 10, 2026; Tue, Mar 10, 2026');
  await expect(box(page, 'anchor').locator('tbody tr')).toHaveCount(5);
  await expect(page.locator('.tc img')).toHaveCount(0);
  expect(await page.locator('main').innerHTML()).not.toContain('onerror');
  expect(await page.evaluate(() => window.hit)).toBeUndefined();
  expect(errors).toEqual([]);
});

test('a position can be chosen only when there are weekdays to choose from', async ({ page }) => {
  await open(page, '?rrule.days=&rrule.pick=3');
  const rule = box(page, 'rrule'), pick = rule.getByLabel('Of those, keep');
  await expect(pick).toBeDisabled();
  await rule.getByLabel('TU').check();
  await expect(pick).toBeEnabled();
  await expect(pick).toHaveValue('3');
  await rule.getByLabel('TU').uncheck();
  await expect(pick).toBeDisabled();
});

test('a rule without a date says so', async ({ page }) => {
  await open(page, '?rrule.freq=WEEKLY&rrule.pick=5');
  await expect(says(page, 'rrule')).toContainText('No result. No week has day number 5 of TU.');
});

for (const width of [320, 390, 1280]) {
  test(`at ${width} pixels nothing is wider than the page`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await open(page, '?anchor.count=10&backoff.attempts=10&rrule.count=6&meeting.zone1=Asia/Kolkata');
    const wide = await page.evaluate(() => {
      const w = document.documentElement.clientWidth;
      return [document.documentElement.scrollWidth > w ? 'page' : '', ...[...document.querySelectorAll('.tc *')].filter((e) => !e.closest('.tc-scroll') && e.getBoundingClientRect().right > w + 0.5).map((e) => `${e.tagName}.${e.className}`)].filter(Boolean);
    });
    expect(wide).toEqual([]);
  });
}

test('nothing on the drawings moves by itself', async ({ page }) => {
  await open(page);
  expect(await page.evaluate(() => document.getAnimations().filter((a) => a.effect?.target?.closest?.('.tc')).length)).toBe(0);
  expect(await page.locator('.tc *').evaluateAll((els) => els.filter((e) => { const s = getComputedStyle(e); return s.animationName !== 'none' || s.transitionDuration.split(', ').some((d) => d !== '0s'); }).length)).toBe(0);
});
