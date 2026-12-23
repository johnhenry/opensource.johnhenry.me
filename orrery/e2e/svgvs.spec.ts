import { test, expect, type Page } from '@playwright/test';

/**
 * Vector Knife planet (#/svgvs): @johnhenry/svgvs cutting a picture along lines and curves. The pieces, the cut
 * paths, the "+" handles and the untouched check all come from the package; everything runs in the page.
 */

function watch(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  return errors;
}
/** Not counted: the favicon, fonts, and the probe for the optional Node companion. */
const mine = (errors: string[]) => errors.filter((e) => !/favicon|fonts\.g|ERR_FAILED|net::|Failed to load resource|orrery\.json|Not allowed to request resource|downloadable font/i.test(e));

async function open(page: Page, hash = '#/svgvs') {
  await page.goto('about:blank');
  await page.goto(`./${hash}`);
  await expect(page.locator('.pg-svgvs')).toBeVisible();
}
const pieces = (page: Page) => page.locator('[data-result] img');
const keys = async (page: Page) => page.locator('[data-table] tr td:nth-child(2)').allTextContents();

test('one straight cut gives two pieces that are the original behind a clip', async ({ page }) => {
  const errors = watch(page);
  await open(page);
  await expect(pieces(page)).toHaveCount(2);
  expect(await keys(page)).toEqual(['a', 'b']);
  await expect(page.locator('[data-call]')).toContainText('x1: 240');
  await expect(page.locator('[data-how]')).toContainText('exact');
  await expect(page.locator('[data-untouched]')).toHaveAttribute('data-untouched', 'yes');
  await expect(page.locator('[data-inside] mark')).toContainText('<clipPath');
  // Every piece really renders as an image.
  await expect.poll(() => pieces(page).evaluateAll((imgs) => (imgs as HTMLImageElement[]).every((i) => i.complete && i.naturalWidth > 0))).toBe(true);
  expect(mine(errors)).toEqual([]);
});

test('presets: two cuts give four pieces, a curve is sampled', async ({ page }) => {
  const errors = watch(page);
  await open(page);
  await page.locator('[data-preset="quarters"]').click();
  await expect(pieces(page)).toHaveCount(4);
  expect(await keys(page)).toEqual(['aa', 'ab', 'ba', 'bb']);
  await page.locator('[data-preset="wave"]').click();
  await expect(pieces(page)).toHaveCount(2);
  await expect(page.locator('[data-how]')).toContainText('sampling');
  await expect(page.locator('[data-call]')).toContainText('points:');
  await expect(page.locator('[data-untouched]')).toHaveAttribute('data-untouched', 'yes');
  expect(mine(errors)).toEqual([]);
});

test('add and remove a cut, and bend one from the keyboard', async ({ page }) => {
  const errors = watch(page);
  await open(page);
  await page.locator('[data-add]').click();
  await expect(pieces(page)).toHaveCount(4);
  await expect(page.locator('[data-cutcount]')).toContainText('2 cuts, cut 2 selected');
  await page.locator('[data-remove]').click();
  await expect(pieces(page)).toHaveCount(2);
  // A "+" handle is a button: activating it from the keyboard adds a point, and the arrows move it.
  await page.locator('.vs-handle.mid').first().focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.vs-handle.pt')).toHaveCount(3);
  await page.locator('.vs-handle.pt').nth(1).focus();
  await page.keyboard.press('Shift+ArrowRight');
  await expect(page.locator('[data-call]')).toContainText('points:');
  await expect(page.locator('[data-how]')).toContainText('sampling');
  await page.keyboard.press('Delete');
  await expect(page.locator('.vs-handle.pt')).toHaveCount(2);
  await expect(page.locator('[data-how]')).toContainText('exact');
  expect(mine(errors)).toEqual([]);
});

test('dragging a point moves the cut', async ({ page }) => {
  const errors = watch(page);
  await open(page);
  const stage = (await page.locator('[data-stage]').boundingBox())!;
  const h = (await page.locator('.vs-handle.pt').first().boundingBox())!;
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(stage.x + stage.width * 0.25, stage.y + 1, { steps: 6 });
  await page.mouse.up();
  // A quarter of the way across a 480-unit picture, give or take a pixel of rounding per browser.
  // Polled as one condition: the start value (240) already passes a lone "greater than 117".
  await expect.poll(async () => {
    const x1 = +(/x1: ([\d.]+)/.exec((await page.locator('[data-call]').textContent()) ?? '')?.[1] ?? NaN);
    return x1 > 117 && x1 < 123;
  }).toBe(true);
  await expect(pieces(page)).toHaveCount(2);
  expect(mine(errors)).toEqual([]);
});

test('the cuts, overlap and crop are deep-linked', async ({ page }) => {
  const errors = watch(page);
  await open(page);
  await page.locator('[data-preset="quarters"]').click();
  await page.locator('[data-overlap]').fill('6');
  await page.locator('[data-crop]').check();
  await expect.poll(() => page.url()).toContain('overlap=6');
  await expect.poll(() => page.url()).toContain('crop=true');
  const url = page.url();
  await page.goto('about:blank');
  await page.goto(url);
  await expect(pieces(page)).toHaveCount(4);
  await expect(page.locator('[data-overlap]')).toHaveValue('6');
  await expect(page.locator('[data-crop]')).toBeChecked();
  await expect(page.locator('[data-call]')).toContainText('{ overlap: 6, crop: true }');
  expect(mine(errors)).toEqual([]);
});

test('prune and cut remove what a piece does not show, and say how much', async ({ page }) => {
  const errors = watch(page);
  await open(page);
  // Clipped only: the untouched check holds and the piece still has every element.
  await expect(page.locator('[data-untouched]')).toHaveAttribute('data-untouched', 'yes');
  await page.locator('[data-code="0"]').click();
  const clipped = await page.locator('[data-out]').inputValue();

  await page.locator('[data-reduce]').selectOption('prune');
  await expect(page.locator('[data-reduced]')).toHaveAttribute('data-reduced', 'yes');
  await expect(page.locator('[data-call]')).toContainText('prune: true');
  await expect(page.locator('[data-table] th')).toContainText(['removed', 'trimmed']);
  await expect(pieces(page)).toHaveCount(2);

  await page.locator('[data-reduce]').selectOption('cut');
  await expect(page.locator('[data-call]')).toContainText('cut: true');
  await expect.poll(() => page.locator('[data-out]').inputValue()).not.toBe(clipped);
  const cut = await page.locator('[data-out]').inputValue();
  // The clip is still there, and at least one shape was trimmed into a path the input did not have.
  expect(cut).toContain('data-split-piece="a"');
  expect((cut.match(/<path/g) ?? []).length).toBeGreaterThan((clipped.match(/<path/g) ?? []).length);
  const trimmed = await page.locator('[data-table] tr').nth(1).locator('td').nth(5).textContent();
  expect(+trimmed!).toBeGreaterThan(0);

  // The choice is deep-linked.
  await expect.poll(() => page.url()).toContain('reduce=cut');
  const url = page.url();
  await page.goto('about:blank');
  await page.goto(url);
  await expect(page.locator('[data-reduce]')).toHaveValue('cut');
  await expect(page.locator('[data-reduced]')).toHaveAttribute('data-reduced', 'yes');

  // A document with a script is left clipped, and the reason is shown.
  await page.locator('[data-code="in"]').click();
  await page.locator('[data-own]').fill('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50"><rect width="100" height="50" fill="teal"/><script>1</script></svg>');
  await page.locator('[data-apply]').click();
  await expect(page.locator('[data-reduced]')).toHaveAttribute('data-reduced', 'no');
  await expect(page.locator('[data-proof]')).toContainText('script');
  expect(mine(errors)).toEqual([]);
});

test('a download is a complete SVG file for that piece', async ({ page }) => {
  const errors = watch(page);
  await open(page);
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('[data-piece="0"]').click()]);
  expect(download.suggestedFilename()).toBe('svgvs-1.svg');
  const fs = await import('node:fs/promises');
  const text = await fs.readFile((await download.path())!, 'utf8');
  expect(text.startsWith('<svg')).toBe(true);
  expect(text).toContain('data-split-piece="a"');
  expect(text).toContain('SPLIT ME'); // the text is still text
  expect(mine(errors)).toEqual([]);
});

test('your own SVG can be pasted in, and a bad one is reported', async ({ page }) => {
  const errors = watch(page);
  await open(page);
  await page.locator('[data-own]').fill('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50"><rect width="100" height="50" fill="teal"/></svg>');
  await page.locator('[data-apply]').click();
  await expect(page.locator('[data-call]')).toContainText('x1: 50');
  await expect(pieces(page)).toHaveCount(2);
  await expect(page.locator('[data-untouched]')).toHaveAttribute('data-untouched', 'yes');
  await page.locator('[data-own]').fill('this is not an svg');
  await page.locator('[data-apply]').click();
  await expect(page.locator('[data-err]')).toBeVisible();
  await expect(page.locator('[data-err]')).toContainText('Could not load that');
  expect(mine(errors)).toEqual([]);
});

test('an SVG file can be opened, and the code of the input and of every piece is shown', async ({ page }) => {
  const errors = watch(page);
  await open(page);
  // The input tab starts with the built-in artwork's code.
  await expect(page.locator('[data-own]')).toHaveValue(/SPLIT ME/);
  const file = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><circle cx="100" cy="50" r="40" fill="tomato"/></svg>';
  await page.locator('[data-file]').setInputFiles({ name: 'dot.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(file) });
  await expect(page.locator('[data-call]')).toContainText('x1: 100');
  await expect(page.locator('[data-own]')).toHaveValue(file);
  await expect(page.locator('[data-code="in"]')).toContainText('dot.svg');
  await expect(pieces(page)).toHaveCount(2);
  // A piece tab shows that piece's whole file: the input plus the wrapper.
  await page.locator('[data-code="1"]').click();
  await expect(page.locator('[data-code-in]')).toBeHidden();
  const out = await page.locator('[data-out]').inputValue();
  expect(out).toContain('data-split-piece="b"');
  expect(out).toContain('<circle cx="100" cy="50" r="40" fill="tomato"/>');
  expect(out.endsWith('</svg>')).toBe(true);
  // It follows the options: cropping changes the piece's viewBox.
  await page.locator('[data-crop]').check();
  await expect(page.locator('[data-out]')).toHaveValue(/viewBox="100 0 100 100"/);
  // A file that is not an SVG is reported, and the picture stays.
  await page.locator('[data-file]').setInputFiles({ name: 'notes.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('hello') });
  await expect(page.locator('[data-err]')).toContainText('Could not load notes.svg');
  await expect(pieces(page)).toHaveCount(2);
  expect(mine(errors)).toEqual([]);
});

test('copy link and copy code answer without errors', async ({ page }) => {
  const errors = watch(page);
  await open(page);
  await page.locator('[data-copy]').click();
  await expect(page.locator('[data-copy]')).toHaveText('copied');
  await page.locator('[data-code="0"]').click();
  await page.locator('[data-copy-out]').click();
  await expect(page.locator('[data-copy-out]')).not.toHaveText('copy code');
  expect(mine(errors)).toEqual([]);
});

test('the untouched check holds for a document with its own groups and clip paths, without an xmlns', async ({ page }) => {
  const errors = watch(page);
  await open(page);
  const docs = [
    '<svg><g fill="red"><rect/></g></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50"><clipPath id="split-clip"><path d="M0 0H9V9Z"/></clipPath><g clip-path="url(#split-clip)"><g><rect width="100" height="50"/></g></g></svg>',
    '<svg viewBox="0 0 100 50"><g><use xlink:href="#a"/></g></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50"/>',
  ];
  for (const doc of docs) {
    await page.locator('[data-code="in"]').click();
    await page.locator('[data-own]').fill(doc);
    await page.locator('[data-apply]').click();
    await expect(page.locator('[data-own]')).toHaveValue(doc);
    await expect(page.locator('[data-untouched]')).toHaveAttribute('data-untouched', 'yes');
  }
});

test('grid, sliver resolution, cut margin, unclipped view and the command line', async ({ page }) => {
  const errors = watch(page);
  await open(page);
  await page.locator('[data-preset="parallel"]').click();
  await expect(pieces(page)).toHaveCount(3);
  await page.locator('[data-grid]').click();
  await expect(pieces(page)).toHaveCount(6);
  await expect(page.locator('[data-joined] img')).toHaveCount(6);
  await expect(page.locator('[data-cli]')).toContainText('npx @johnhenry/svgvs poster.svg --line 160,0,160,320');
  await page.locator('[data-preset="sliver"]').click();
  await page.locator('[data-res]').fill('32');
  await page.locator('[data-res]').blur();
  await expect(pieces(page)).toHaveCount(2);
  await page.locator('[data-res]').fill('1024');
  await page.locator('[data-res]').blur();
  await expect(pieces(page)).toHaveCount(3);
  await page.locator('[data-id="kite"]').click();
  await page.locator('[data-reduce]').selectOption('cut');
  await page.locator('[data-margin]').fill('0');
  await expect(page.locator('[data-call]')).toContainText('cutMargin: 0');
  await expect(page.locator('[data-cli]')).toContainText('--cut-margin 0');
  await page.locator('[data-unclipped]').check();
  await expect(pieces(page)).toHaveCount(2);
  expect(mine(errors)).toEqual([]);
});
