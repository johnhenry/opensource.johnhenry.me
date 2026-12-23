import { test, expect } from '@playwright/test';

/** Temporal Loom planet (#/temporals): the payday preset and the meeting finder. */

test('a manual change drops the payday preset rule', async ({ page }) => {
  await page.goto('./#/temporals');
  await page.locator('[data-preset="payday"]').click();
  await expect(page.locator('#out-rrule')).toContainText('BYSETPOS=-1');

  await page.locator('#c-freq').selectOption('weekly');
  await expect(page.locator('#out-rrule')).toContainText('FREQ=WEEKLY');
  await expect(page.locator('#out-rrule')).not.toContainText('BYSETPOS');

  await page.locator('[data-preset="payday"]').click();
  await page.locator('#c-ordinal').selectOption('1');
  await expect(page.locator('#out-rrule')).not.toContainText('BYSETPOS');
});

test('meeting slots: holidays are judged on local dates and times are labelled UTC', async ({ page }) => {
  // 07:00 on 2026-01-02 in Tokyo is still 2026-01-01 in UTC.
  await page.goto('./#/temporals?tab=meet&meetTzA=Asia/Tokyo&meetTzB=Australia/Sydney&meetStartA=07:00&meetStartB=07:00&meetRangeStart=2025-12-30&meetRangeDays=7');
  await expect(page.locator('#mt-holiday-note')).toContainText('correctly excluded');
  await expect(page.locator('#mt-slots .occ-row').first()).toContainText('UTC');
});
