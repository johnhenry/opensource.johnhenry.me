import { test, expect, type Page } from '@playwright/test';

async function open(page: Page, query = '') {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`./#/raijin${query}`);
  await expect(page.locator('.pg-raijin .rj-blk').first()).toBeVisible();
  return errors;
}

test('default state finalizes blocks and draws gossip as its own message type', async ({ page }) => {
  const errors = await open(page);
  await expect(page.locator('.pg-raijin path.m-g').first()).toBeAttached();
  await expect(page.locator('.pg-raijin .rj-blkda').first()).toContainText('verify ✓ · decode ✓');
  await expect(page.locator('.pg-raijin [data-o="err"]')).toBeHidden();
  expect(errors).toEqual([]);
});

test('a tampered signature throws and a wrong nonce becomes a revert receipt', async ({ page }) => {
  await open(page);
  const auto = page.locator('.pg-raijin [data-i="auto"]');
  await auto.uncheck();
  await page.locator('.pg-raijin [data-a="tamper"]').click();
  await expect(page.locator('.pg-raijin .rj-log li', { hasText: 'threw for the tampered tx' })).toBeVisible();
  await page.locator('.pg-raijin [data-a="badnonce"]').click();
  await expect(page.locator('.pg-raijin .rj-log li', { hasText: 'wrong-nonce tx got a revert receipt' })).toBeVisible({ timeout: 30_000 });
});

// A click is lost when its button moves between mouse down and mouse up (#177).
for (const [name, width] of [['wide', 1400], ['narrow', 390]] as const) {
  test(`the buttons below the live lists stay where they are while blocks and transactions arrive (${name})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await open(page, '?bt=400');
    await page.evaluate(() => {
      const button = document.querySelector('.pg-raijin [data-a="da-run"]')!;
      const panel = button.closest('.rj-da')!;
      const seen: Record<string, number> = ((window as any).__tops = {});
      (function sample() {
        const top = Math.round(panel.getBoundingClientRect().top + scrollY);
        seen[top] = (seen[top] ?? 0) + 1;
        requestAnimationFrame(sample);
      })();
    });
    await page.locator('.pg-raijin [data-a="spam"]').click();
    await expect.poll(() => page.locator('.pg-raijin .rj-blocks .rj-blk').count(), { timeout: 45_000 }).toBeGreaterThan(12);
    const tops = Object.keys(await page.evaluate(() => (window as any).__tops as Record<string, number>));
    expect(tops, 'every distance from the top of the page the panel had').toHaveLength(1);
  });
}

test('the zip bomb is refused with DASizeLimitError', async ({ page }) => {
  await open(page);
  await page.locator('.pg-raijin [data-a="da-bomb"]').click();
  await expect(page.locator('.pg-raijin [data-o="dabomb"]')).toContainText('DASizeLimitError');
});

test('over bytes, with submission to one follower, gossip still gets the tx into a block', async ({ page }) => {
  const errors = await open(page, '?bytes=true&follower=true&auto=false');
  await expect(page.locator('.pg-raijin .rj-quorum')).toContainText(/wire [1-9]\d* packets/);
  await page.locator('.pg-raijin [data-a="send"]').click();
  await expect(page.locator('.pg-raijin .rj-receipts li.ok', { hasText: 'alice → bob' }).first()).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.pg-raijin [data-o="err"]')).toBeHidden();
  await expect(page.locator('.pg-raijin .rj-log li', { hasText: 'engine error' })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('cross-tab: a tx submitted in either tab reaches the leader by gossip', async ({ context }) => {
  const tabs = [await context.newPage(), await context.newPage()];
  for (const tab of tabs) await tab.goto('./#/raijin?auto=false&ct=true&ctN=2&ctRoom=e2e');
  for (const tab of tabs) await expect(tab.locator('[data-a="ct-send"]')).toBeVisible({ timeout: 30_000 });
  // One of the two is a follower, so its transaction is only included if gossip carries it to the leader.
  const block = (tab: Page, height: number) =>
    tab.locator('.rj-ct-body .rj-blk', { has: tab.locator('.rj-bh', { hasText: new RegExp(`^#${height}$`) }) });
  let height = 1;
  for (const tab of tabs) {
    await tab.bringToFront();
    // A tab signs with the nonce its own validator has, so it has to have finalized the block before: the tab that
    // submitted it shows that block a moment earlier than the other one does.
    if (height > 1) await expect(block(tab, height - 1)).toBeVisible({ timeout: 40_000 });
    await tab.locator('[data-a="ct-send"]').click();
    await expect(block(tab, height)).toContainText('1 tx', { timeout: 40_000 });
    height++;
  }
});
