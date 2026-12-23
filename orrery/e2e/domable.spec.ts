import { test, expect, type Page } from '@playwright/test';

/**
 * Domable Prism planet (#/domable): domable 0.0.2's createElement props. A function on* prop is a listener (never an inline
 * handler attribute), a ".name" key is a DOM property, style takes an object, null/false are skipped, nested arrays flatten.
 */

function watch(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  return errors;
}
const mine = (errors: string[]) => errors.filter((e) => !/favicon|manifest|apple-touch|downloadable font/i.test(e));

test('createElement props: listeners, properties, style objects, skipped values and flattened arrays', async ({ page }) => {
  const errors = watch(page);
  await page.goto('./#/domable');
  const table = page.locator('[data-el="props-table"]');
  await expect(table.locator('tbody tr')).not.toHaveCount(0);
  await expect(table.locator('td.bad')).toHaveCount(0);
  await expect(table.locator('tr[data-kind="listener"]')).toHaveCount(5);
  await expect(table.locator('tr[data-kind="property"]').filter({ hasText: 'el.value = "7"' })).toHaveCount(1);
  await expect(table.locator('tr[data-kind="property"]').filter({ hasText: 'el.value = "b"' })).toHaveCount(1);
  await expect(table.locator('tr[data-kind="class list"]').filter({ hasText: 'class="ready"' })).toHaveCount(1);
  await expect(table.locator('tr[data-kind="style object"]')).toContainText('--tint: tomato');
  await expect(table).toHaveAttribute('data-skipped', '4');
  const preview = page.locator('[data-el="props-preview"]');
  // the real node: its listener works and its property was set
  const counter = preview.locator('button', { hasText: 'clicked' });
  await counter.click();
  await counter.click();
  await expect(preview.locator('button output')).toHaveText('2');
  await expect(page.locator('[data-el="props-events"]')).toContainText('click 2');
  await expect(preview.locator('input[type="range"]')).toHaveValue('7');
  await expect(preview.locator('li')).toHaveCount(5);
  // the { signal } listener logs until its controller is aborted
  const log = page.locator('[data-el="props-events"]');
  await preview.getByRole('button', { name: 'ping', exact: true }).click();
  await expect(log.locator('li', { hasText: /· ping$/ })).toHaveCount(1);
  await preview.getByRole('button', { name: 'stop pinging' }).click();
  await preview.getByRole('button', { name: 'ping', exact: true }).click();
  await expect(log.locator('li', { hasText: /· ping$/ })).toHaveCount(1);
  // serialized: no inline handler, no value attribute
  const text = page.locator('[data-el="props-text"]');
  await expect(text).not.toContainText('onclick');
  await expect(text).not.toContainText('value=');
  expect(mine(errors), mine(errors).join('\n')).toEqual([]);
});

test('scaffold files run: import map, a mounted component, SVG built in the SVG namespace', async ({ page }) => {
  const errors = watch(page);
  await page.goto('./#/domable');
  await page.locator('.pg-domable [data-preset="svg"]').click();
  const out = page.locator('[data-el="scaffold-out"]');
  await expect(out).toContainText('<script type="importmap">');
  await expect(out).toContainText('document.body.append(Svg())');
  await page.locator('[data-scaffold="component"]').click();
  await expect(out).toContainText('createSVGElement as s');
  // run the component's source against the package the planet itself uses
  const source = (await out.textContent())!;
  const built = await page.evaluate((src) => {
    const make = (ns: string | null) => (tag: string | null, attrs: Record<string, string>, ...kids: (Node | string)[]) => {
      const el = !tag ? new DocumentFragment() : ns ? document.createElementNS(ns, tag) : document.createElement(tag);
      for (const [k, v] of Object.entries(attrs)) (el as Element).setAttribute(k, v);
      el.append(...kids);
      return el;
    };
    const body = src.replace(/^import .*$/m, '').replace('export default function', 'return function');
    const component = new Function('h', 's', body)(make(null), make('http://www.w3.org/2000/svg')) as () => DocumentFragment;
    const svg = component().querySelector('svg')!;
    return [svg.namespaceURI, svg.querySelectorAll('line').length];
  }, source);
  expect(built).toEqual(['http://www.w3.org/2000/svg', 4]);
  expect(mine(errors), mine(errors).join('\n')).toEqual([]);
});

test('hyperscript panel: domToHyperscript data, and fn / indent options for domToSource', async ({ page }) => {
  await page.goto('./#/domable');
  const text = page.locator('[data-el="hs-text"]');
  await page.locator('[data-hs="data"]').click();
  await expect(text).toContainText('"tag": "article"');
  await page.locator('[data-hs="src"]').click();
  await page.locator('[data-el="hs-fn"]').fill('el');
  await page.locator('[data-el="hs-indent"]').uncheck();
  await expect(text).toContainText('el("article", {');
});

test('MathML panel: Symbolic.parse builds the tree', async ({ page }) => {
  await page.goto('./#/domable');
  const stage = page.locator('[data-el="mathml-f-stage"]');
  await expect(stage.locator('math msup')).toHaveCount(1);
  await page.locator('[data-el="mathml-f"]').fill('piecewise(x > 0, sqrt(x), -pi/x) + sum(k, 1, 5, k)');
  await expect(stage.locator('math msqrt')).toHaveCount(1);
  await expect(stage.locator('math mtable mtr')).toHaveCount(2);
  await expect(stage.locator('math munderover')).toHaveCount(1);
  await page.locator('[data-el="mathml-f"]').fill('x +');
  await expect(page.locator('[data-el="mathml-f"]')).toHaveClass(/bad/);
});
