import { test, expect, type Page } from '@playwright/test';

/**
 * Signal Sky: the zero-input state publishes and draws, and the microphone is released whenever it should be.
 * getUserMedia is replaced by an oscillator stream, so no device or permission prompt is involved; `__mics` records every
 * stream handed out, and `__micDelay` holds the "prompt" open.
 */
test.use({ serviceWorkers: 'block' });

async function fakeMic(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __mics: MediaStream[]; __micDelay: number };
    w.__mics = [];
    w.__micDelay = 0;
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: async () => {
          await new Promise((r) => setTimeout(r, w.__micDelay));
          const ctx = new AudioContext();
          const out = ctx.createMediaStreamDestination();
          const osc = ctx.createOscillator();
          osc.connect(out);
          osc.start();
          w.__mics.push(out.stream);
          return out.stream;
        },
      },
    });
  });
}
const states = (page: Page) =>
  page.evaluate(() => (window as unknown as { __mics: MediaStream[] }).__mics.map((s) => s.getTracks()[0].readyState));
const prop = (page: Page, name: string) =>
  page.evaluate((n) => (document.querySelector('.pg-signals') as HTMLElement | null)?.style.getPropertyValue(n) ?? '', name);

test('the default state publishes and draws with no input and no errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('./#/signals');
  await expect.poll(() => prop(page, '--room-date-asia-tokyo-hour24')).not.toBe('');
  await expect.poll(() => prop(page, '--room-framed-top')).toBe('1');
  await expect.poll(() => prop(page, '--room-input-name')).toBe('"Ada"');
  await expect.poll(() => prop(page, '--room-viewport-width')).toBe('1400');
  await expect.poll(() => prop(page, '--room-time-second')).not.toBe('');
  expect(await page.locator('.pg-name-tag').evaluate((el) => getComputedStyle(el, '::after').content)).toBe('"Ada"');
  expect(await page.locator('.pg-stylesheet-pre').textContent()).toContain('.pg-ring');
  expect(await page.locator('.pg-time-source').textContent()).toContain("name: 'time'");
  // The gate bar has a width from either branch: calc(), or --room-map() where @function exists.
  await expect.poll(() => page.locator('.pg-gate-bar').evaluate((el) => el.getBoundingClientRect().width)).toBeGreaterThan(20);
  expect(errors).toEqual([]);
});

test('turning the microphone off and on again releases each stream', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await fakeMic(page);
  await page.goto('./#/signals');
  const toggle = page.locator('.pg-audio-toggle');
  for (let i = 0; i < 2; i++) {
    await toggle.check();
    await expect(page.locator('.pg-audio-status')).toHaveText('microphone live');
    await expect.poll(() => prop(page, '--room-audio-level')).not.toBe('');
    await toggle.uncheck();
    await expect(page.locator('.pg-audio-status')).toHaveText('microphone off');
    expect(await prop(page, '--room-audio-level')).toBe('');
  }
  expect(await states(page)).toEqual(['ended', 'ended']);
  expect(await prop(page, '--room-viewport-width')).not.toBe('');
  expect(errors).toEqual([]);
});

test('a microphone granted after leaving the planet is stopped', async ({ page }) => {
  await fakeMic(page);
  await page.goto('./#/signals');
  await page.locator('.pg-audio-toggle').waitFor();
  await page.evaluate(() => { (window as unknown as { __micDelay: number }).__micDelay = 1500; });
  await page.locator('.pg-audio-toggle').check();
  await page.evaluate(() => { location.hash = '#/'; });
  await expect.poll(() => states(page)).toEqual(['ended']);
});
