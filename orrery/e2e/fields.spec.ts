import { test, expect, type Page } from '@playwright/test';

/**
 * Header Fields planet (#/fields): @johnhenry/http-fields parsing and serializing in the page. Every preset parses except the
 * one that shows a rejected field; the Priority controls and the header-name types are checked through the page.
 */

async function open(page: Page, hash = '#/fields') {
  await page.goto('about:blank');
  await page.goto(`./${hash}`);
  await expect(page.locator('.pg-fields')).toBeVisible();
}

test('every preset parses, except the invalid one', async ({ page }) => {
  await open(page);
  const presets = await page.locator('.fld-preset option').allTextContents();
  expect(presets.length).toBeGreaterThan(10);
  for (const [i, name] of presets.entries()) {
    await page.locator('.fld-preset').selectOption(String(i));
    if (name.startsWith('Invalid')) await expect(page.locator('.fld-error'), name).toContainText('parse error');
    else await expect(page.locator('.fld-error'), name).toBeHidden();
  }
});

test('the Priority controls write the header with serializePriority', async ({ page }) => {
  await open(page);
  await expect(page.locator('.fld-urgency')).toHaveValue('1');
  await page.locator('.fld-urgency').fill('5');
  await expect(page.locator('.fld-value')).toHaveValue('u=5, i');
  await page.locator('.fld-incremental').uncheck();
  await page.locator('.fld-urgency').fill('3');
  await expect(page.locator('.fld-value')).toHaveValue('');
  await expect(page.locator('.fld-error')).toBeHidden();
});

test('auto-detect uses the type a known header name fixes', async ({ page }) => {
  await open(page, '#/fields?name=accept-ch&value=Device-Memory&type=auto');
  await expect(page.locator('.fld-detected')).toHaveText('type: list');
  await open(page, '#/fields?name=x-other&value=Device-Memory&type=auto');
  await expect(page.locator('.fld-detected')).toHaveText('type: item');
});

test('editing the value of a parsed date changes the serialized header', async ({ page }) => {
  await open(page, '#/fields?name=x-date&value=%401672531200&type=item');
  const editor = page.locator('.fld-editor');
  await editor.fill((await editor.inputValue()).replace('2023-01-01T00:00:00.000Z', '2024-01-01T00:00:00.000Z'));
  await page.locator('.fld-editor-run').click();
  await expect(page.locator('.fld-editor-out')).toHaveText('@1704067200');
});
