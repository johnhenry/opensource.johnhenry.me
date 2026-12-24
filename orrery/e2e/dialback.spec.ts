import { test, expect } from '@playwright/test';

/** The JSX Studio's deploy tab hands off to this planet: it has to pick the note up and show it, as text. */
test('#/dialback: shows the handoff from studio once', async ({ page }) => {
  await page.addInitScript(() => {
    if (!location.protocol.startsWith('http') || sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    const payload = { note: 'sent from the <b>Deploy</b> pipeline' };
    sessionStorage.setItem('orrery:handoff', JSON.stringify({ from: 'studio', to: 'dialback', kind: 'note', payload, at: Date.now() }));
  });
  await page.goto('./#/dialback');
  const banner = page.locator('.pg-dialback .handoff-banner');
  await expect(banner).toContainText('from #/studio');
  await expect(banner).toContainText('sent from the <b>Deploy</b> pipeline');
  await page.reload();
  await expect(page.locator('.pg-dialback .editor')).toBeVisible();
  await expect(banner).toHaveCount(0);
});

/** Firefox has no Request.body and takes no stream as one; the in-page Server and the Agent both build on them (#137). */
test('#/dialback: a request with no body is answered, and so is the next one', async ({ page }) => {
  await page.goto('./#/dialback?slowmo=false');
  const head = page.locator('.pg-dialback .resp-head');
  await expect(head).toContainText('200');
  await expect(page.locator('.pg-dialback .resp-body')).toContainText('"count": 1');
  await page.locator('.pg-dialback .send').click();
  await expect(page.locator('.pg-dialback .resp-body')).toContainText('"count": 2');
  await expect(page.locator('.pg-dialback .totals')).toContainText('2 tunnelled · 2 answered');
});

test('#/dialback: a request body reaches the handler as it was sent', async ({ page }) => {
  await page.goto('./#/dialback?slowmo=false&preset=echo');
  const body = page.locator('.pg-dialback .resp-body pre').first();
  await expect(body).toContainText('"method": "POST"');
  const echoed = async () => JSON.parse(await body.innerText());
  expect((await echoed()).body).toBe('{"hello":"tunnel"}');
  expect((await echoed()).headers['content-type']).toBe('application/json');
  await page.locator('.pg-dialback .reqbody').fill('snowman ☃ and text');
  await page.locator('.pg-dialback .send').click();
  await expect.poll(async () => (await echoed()).body).toBe('snowman ☃ and text');
});
