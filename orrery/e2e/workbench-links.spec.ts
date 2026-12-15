import { test, expect, type Page } from '@playwright/test';

/**
 * Untrusted Desk, "Link windows" (#/workbench): constrain's window-algebra adapter on the desk.
 * Links are state in window-algebra's extension-data slot; they are made by a Shift-release (createSnap), kept by a connection,
 * drawn by a link overlay, ruled by a group (createGroups) and ignored by a bypass (Alt, or "links on" off).
 */

const DESK = '#/workbench';
const errorsOf = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  return errors;
};
const mine = (errors: string[]) => errors.filter((e) => !/favicon|Failed to load resource|TrustedHTML|require-trusted-types-for|ResizeObserver loop/i.test(e));

async function openDesk(page: Page) {
  await page.goto('about:blank');
  await page.goto(`./${DESK}`);
  await expect(page.locator('wb--note-card').first()).toBeVisible();
  await expect(page.locator('[data-linkcount]')).toBeVisible();
}
/** A window's box relative to the stage (the page scrolls while the pointer drags near its edge). */
const rect = async (page: Page, id: string) => {
  const [b, s] = await Promise.all([page.locator(`wa-stage wm-view[data-view="${id}"]`).boundingBox(), page.locator('wa-stage').boundingBox()]);
  return { x: b!.x - s!.x, y: b!.y - s!.y, width: b!.width, height: b!.height };
};
const handle = (page: Page, id: string) => page.locator(`wa-stage wm-view[data-view="${id}"] [data-wm-handle="move"]`);
const count = (page: Page) => page.locator('[data-linkcount]');
const steps = (page: Page) => page.locator('[data-history]');

/** Drag a window's title bar by (dx, dy); `hold` keys are down while the pointer is released. */
async function drag(page: Page, id: string, dx: number, dy: number, hold: string[] = [], from: string[] = []) {
  await page.locator('wa-stage').evaluate((el) => el.scrollIntoView({ block: 'center' })); // the whole stage in view, clear of the sticky header, so no pointer position is off-screen
  const b = (await handle(page, id).boundingBox())!;
  const x = b.x + 60, y = b.y + b.height / 2;
  await page.mouse.move(x, y);
  for (const k of from) await page.keyboard.down(k);
  await page.mouse.down();
  for (const k of from) await page.keyboard.up(k);
  await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 4 });
  await page.mouse.move(x + dx, y + dy, { steps: 4 });
  for (const k of hold) await page.keyboard.down(k);
  await page.mouse.up();
  for (const k of hold) await page.keyboard.up(k);
}
async function floatAndLink(page: Page) {
  await page.locator('[data-act="linkdemo"]').click();
  await expect(count(page)).toHaveAttribute('data-count', '1');
  await expect(page.locator('[data-links-list] [data-state="active"]')).toHaveCount(1);
}

test.describe('Link windows', () => {
  test('Float and link makes one active link; dragging one window carries the other, and the drag is one undo step', async ({ page }) => {
    const errors = errorsOf(page);
    await openDesk(page);
    await floatAndLink(page);
    const [n0, c0] = [await rect(page, 'notes'), await rect(page, 'clips')];
    const before = Number(await steps(page).getAttribute('data-steps'));
    await drag(page, 'notes', 70, 50);
    await expect.poll(async () => Math.round((await rect(page, 'clips')).y - c0.y)).toBeGreaterThan(20);
    const [n1, c1] = [await rect(page, 'notes'), await rect(page, 'clips')];
    expect(Math.round(n1.x - n0.x)).toBeGreaterThan(20);
    expect(Math.round(n1.y - n0.y)).toBe(Math.round(c1.y - c0.y)); // they moved together
    expect(Math.round(c1.x - n1.x)).toBe(Math.round(c0.x - n0.x)); // and kept their gap
    await expect(steps(page)).toHaveAttribute('data-steps', String(before + 1)); // a whole drag, partners included: one step
    await page.locator('[data-act="undo"]').click();
    await expect.poll(async () => Math.round((await rect(page, 'clips')).y)).toBe(Math.round(c0.y));
    expect(Math.round((await rect(page, 'notes')).y)).toBe(Math.round(n0.y));
    expect(mine(errors)).toEqual([]);
  });

  test('"links on" off, and Alt held, ignore the links for a gesture without removing them', async ({ page }) => {
    await openDesk(page);
    await floatAndLink(page);
    const c0 = await rect(page, 'clips');
    await page.locator('[data-links]').uncheck();
    await drag(page, 'notes', 0, 60);
    await expect.poll(async () => (await rect(page, 'notes')).y).toBeGreaterThan(c0.y + 20);
    expect(Math.round((await rect(page, 'clips')).y)).toBe(Math.round(c0.y)); // clips stayed
    await expect(count(page)).toHaveAttribute('data-count', '1'); // the link is still there
    await page.locator('[data-links]').check();
    await page.locator('[data-act="undo"]').click();
    const c1 = await rect(page, 'clips');
    await drag(page, 'notes', 0, 60, []); // linked again: partner follows
    await expect.poll(async () => Math.round((await rect(page, 'clips')).y - c1.y)).toBeGreaterThan(20);
    // Alt held as the drag starts bypasses the links for that gesture (and only that one)
    const c1b = await rect(page, 'clips');
    await drag(page, 'notes', 0, 40, [], ['Alt']);
    expect(Math.round((await rect(page, 'clips')).y)).toBe(Math.round(c1b.y));
    // "Ignore links once" (connection.bypass.next()) is the touch alternative to Alt, and is consumed by one gesture
    const c2 = await rect(page, 'clips');
    await page.locator('[data-act="bypassnext"]').click();
    await expect(page.locator('[data-act="bypassnext"]')).toHaveAttribute('aria-pressed', 'true');
    await drag(page, 'notes', 0, 40);
    await expect(page.locator('[data-act="bypassnext"]')).toHaveAttribute('aria-pressed', 'false');
    expect(Math.round((await rect(page, 'clips')).y)).toBe(Math.round(c2.y));
  });

  test('releasing a drag with Shift held turns the drop into a link (createSnap), in one undo step with the drop', async ({ page }) => {
    const errors = errorsOf(page);
    await openDesk(page);
    await floatAndLink(page);
    await page.locator('[data-act="link-remove"]').click();
    await expect(count(page)).toHaveAttribute('data-count', '0');
    // pull Clips away, then drop it next to Notes again with Shift held
    await drag(page, 'clips', 120, 90);
    const before = Number(await steps(page).getAttribute('data-steps'));
    const n = await rect(page, 'notes');
    const c = await rect(page, 'clips');
    await drag(page, 'clips', Math.round(n.x + n.width + 14 - c.x), Math.round(n.y - c.y + 6), ['Shift']);
    await expect(count(page)).toHaveAttribute('data-count', '1');
    await expect(page.locator('[data-link-msg]')).toContainText('linked');
    await expect(steps(page)).toHaveAttribute('data-steps', String(before + 1));
    await page.locator('[data-act="undo"]').click();
    await expect(count(page)).toHaveAttribute('data-count', '0'); // the link and the drop go back together
    expect(mine(errors)).toEqual([]);
  });

  test('a link is inspectable (the overlay names it), can be turned off and on, and survives a reload', async ({ page }) => {
    await openDesk(page);
    await floatAndLink(page);
    await page.locator('[data-act="link-inspect"]').click();
    await expect(page.locator('[data-link-msg]')).toContainText('link-gap');
    await expect(page.locator('[data-wm-overlay-layer]')).toContainText('snap:notes+clips');
    await page.locator('[data-act="link-toggle"]').click();
    await expect(page.locator('[data-links-list] [data-state="disabled"]')).toHaveCount(1);
    await page.locator('[data-act="link-toggle"]').click();
    await expect(page.locator('[data-links-list] [data-state="active"]')).toHaveCount(1);
    await page.waitForTimeout(300);
    await page.reload();
    await expect(page.locator('wb--note-card').first()).toBeVisible();
    await expect(count(page)).toHaveAttribute('data-count', '1'); // saved with the desk
    await page.locator('[data-act="reset"]').click();
    await expect(count(page)).toHaveAttribute('data-count', '0'); // Reset desk clears the links with the windows
  });

  test('the equal-width rule (createGroups) links every floating window, and a resize of one resizes the rest', async ({ page }) => {
    const errors = errorsOf(page);
    await openDesk(page);
    await page.locator('[data-open="report"]').click(); // opens floating
    await expect(page.locator('wa-stage wm-view[data-view="report"]')).toBeVisible();
    await handle(page, 'notes').click();
    await page.locator('[data-act="float"]').click(); // Notes floats too
    await expect(page.locator('[data-floatbox]')).toContainText('Notes');
    await page.locator('[data-eqw]').check();
    await expect(count(page)).toHaveAttribute('data-count', '1');
    await expect(page.locator('[data-links-list]')).toContainText('notes');
    await expect(page.locator('[data-links-list]')).toContainText('report');
    await expect.poll(async () => Math.round((await rect(page, 'notes')).width)).toBe(Math.round((await rect(page, 'report')).width));
    // keyboard resize of the focused window carries its partner's width
    await handle(page, 'notes').click();
    await page.locator('wa-stage wm-view[data-view="notes"]').evaluate((el: HTMLElement) => { el.setAttribute('tabindex', '-1'); el.focus(); }); // the click left DOM focus on the checkbox
    const w0 = (await rect(page, 'report')).width;
    await page.keyboard.press('Control+Alt+Shift+ArrowLeft');
    await expect.poll(async () => Math.round((await rect(page, 'report')).width)).toBe(Math.round(w0 - 10));
    expect(Math.round((await rect(page, 'notes')).width)).toBe(Math.round((await rect(page, 'report')).width));
    await page.locator('[data-eqw]').uncheck();
    await expect(count(page)).toHaveAttribute('data-count', '0');
    expect(mine(errors)).toEqual([]);
  });
});
