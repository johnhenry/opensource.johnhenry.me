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

test('the zip bomb is refused with DASizeLimitError', async ({ page }) => {
  await open(page);
  // By keyboard: new blocks move the button down, and a mouse click is lost when that happens between press and release (#176).
  await page.locator('.pg-raijin [data-a="da-bomb"]').press('Enter');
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
