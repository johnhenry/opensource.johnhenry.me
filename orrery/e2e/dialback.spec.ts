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
