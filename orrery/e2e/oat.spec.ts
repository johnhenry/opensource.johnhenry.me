import { test, expect, type Page } from '@playwright/test';
import { buildArtifact, computeDigest, encodeCanonical, generateSigningKey, type UiProposalEnvelope } from '@johnhenry/oat-protocol';
import { encodePacket, generatePackets, prepareSource } from '@johnhenry/oat-qr-fountain';
import QRCode from 'qrcode';

/**
 * Optical Transport planet (#/oat): <optical-send> feeding <optical-receive> in one page. A scanned artifact is untrusted
 * input, so one test builds a hostile one here, renders its QR frames, and feeds them to the receiver as a camera would.
 */

const HOSTILE = '<img src="x" onerror="window.__pwned = 1">Guest network';

/** QR frames (module matrices) for a signed artifact whose proposed UI will be downgraded to its fallback text. */
async function hostileFrames() {
  const uiProposal: UiProposalEnvelope = {
    type: 'ui.proposal', version: 1, proposalId: 'p1', origin: { id: 'elsewhere' }, title: 'hello',
    preferredView: { kind: 'safe-html', html: '<p>hi</p>', sanitizationProfile: 'forms' },
    fallbackView: { kind: 'text', body: HOSTILE },
    requestedCapabilities: [], requestedProfile: 'sandboxed-html',
  };
  const { secretKey } = generateSigningKey(); // any key: the default trust mode accepts every valid signature
  const artifact = await buildArtifact({ mediaType: 'text/plain', payload: new TextEncoder().encode('x'), sign: { secretKey }, uiProposal });
  const id = computeDigest(new TextEncoder().encode(artifact.id)).value.slice(0, 16);
  const source = prepareSource(encodeCanonical(artifact), 200, id);
  const packets = generatePackets(source);
  return Array.from({ length: source.sourceBlockCount * 3 + 20 }, () => {
    const qr = QRCode.create([{ data: encodePacket(packets.next().value), mode: 'byte' }], { errorCorrectionLevel: 'M' });
    return { size: qr.modules.size, data: Array.from(qr.modules.data) };
  });
}

async function open(page: Page, hash = '#/oat') {
  await page.goto('about:blank');
  await page.goto(`./${hash}`);
  await expect(page.locator('.pg-oat')).toBeVisible();
}

test('the default artifact arrives, and editing does not stack frame timers', async ({ page }) => {
  await open(page);
  await expect(page.locator('.pg-oat .decision')).toContainText('accept-safe', { timeout: 40_000 });
  const name = page.locator('.pg-oat .f-name');
  for (let i = 0; i < 5; i++) {
    await name.fill(`n${i}`);
    await page.waitForTimeout(500); // past the 250 ms debounce, so each edit re-prepares
  }
  const frames = () => page.locator('.pg-oat .s-frame').textContent().then(Number);
  await page.locator('.pg-oat .s-toggle').click(); // pause
  const paused = await frames();
  await page.waitForTimeout(700);
  expect(await frames()).toBe(paused);
});

test('a hostile fallback body from a scanned artifact stays text', async ({ page }) => {
  await open(page, '#/oat?mode=camera'); // camera mode: the loopback sender is not fed to the receiver
  await expect(page.locator('.pg-oat .s-state')).toHaveText('transmitting');
  await page.evaluate((frames) => {
    const receiver = document.querySelector('.pg-oat optical-receive') as HTMLElement & { processFrame(i: ImageData): void };
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    for (const { size, data } of frames) {
      canvas.width = canvas.height = (size + 8) * 4;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#000';
      data.forEach((on, i) => { if (on) ctx.fillRect((i % size + 4) * 4, (Math.floor(i / size) + 4) * 4, 4, 4); });
      receiver.processFrame(ctx.getImageData(0, 0, canvas.width, canvas.height));
    }
  }, await hostileFrames());
  await expect(page.locator('.pg-oat .decision')).toContainText('downgrade');
  await expect(page.locator('.pg-oat .safeview p')).toHaveText('Guest network');
  await page.waitForTimeout(500); // an onerror handler would have run by now
  expect(await page.evaluate(() => (window as unknown as { __pwned?: number }).__pwned)).toBeUndefined();
});

test('"ask first" holds the proposed UI until it is shown', async ({ page }) => {
  await open(page, '#/oat?approval=prompt');
  await expect(page.locator('.pg-oat .r-consent')).toBeVisible({ timeout: 40_000 });
  await expect(page.locator('.pg-oat .safeview')).toHaveCount(0);
  await page.locator('.pg-oat .r-consent').click();
  await expect(page.locator('.pg-oat .sv-body')).toBeVisible();
});

test('damaged and duplicated frames are counted and the transfer still completes', async ({ page }) => {
  await open(page, '#/oat?corrupt=40&dup=40');
  await expect(page.locator('.pg-oat .decision')).toContainText('accept-safe', { timeout: 50_000 });
  expect(Number(await page.locator('.pg-oat .r-damaged').textContent())).toBeGreaterThan(0);
  expect(Number(await page.locator('.pg-oat .r-dupes').textContent())).toBeGreaterThan(0);
  await expect(page.locator('.pg-oat .s-rate')).toContainText('KB/min');
});
