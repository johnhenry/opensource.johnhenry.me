import { test, expect, type Page } from '@playwright/test';

/** Math Observatory (#/math): symbolic extras, exact arithmetic, and the statistics and graph modes. */

async function open(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./#/math');
  await expect(page.locator('.pg-math')).toBeVisible();
  return errors;
}

test('symbolic mode shows limits, the ODE solution and shader code', async ({ page }) => {
  const errors = await open(page);
  await page.getByRole('tab', { name: /Symbolic/ }).click();
  const results = page.locator('.pg-math .mo-kv').filter({ hasText: 'WGSL' });
  await expect(results).toContainText('x→0⁺');
  await expect(results).toContainText('y′=f·y');
  await page.locator('[data-tex]').fill('\\frac{\\sin x}{x}');
  await page.locator('[data-tex]').press('Enter');
  await expect(page.locator('[data-expr]')).toHaveValue('sin(x)/x');
  await expect(page.locator('[data-exact]')).toContainText('3/10');
  expect(errors).toEqual([]);
});

test('statistics and graphs modes draw results', async ({ page }) => {
  const errors = await open(page);
  await page.getByRole('tab', { name: /Statistics/ }).click();
  const stats = page.locator('.mo-stage:visible');
  await expect(stats).toContainText('variance');
  await stats.getByRole('button', { name: 'curve fit' }).click();
  await expect(stats).toContainText('converged');
  await stats.getByRole('button', { name: 'Monte Carlo π' }).click();
  await expect(stats).toContainText('estimate');
  await page.getByRole('tab', { name: /Graphs/ }).click();
  const graphs = page.locator('.mo-stage:visible');
  await expect(graphs).toContainText('total weight');
  await graphs.getByRole('button', { name: 'strongly connected' }).click();
  await expect(graphs).toContainText('#1');
  expect(errors).toEqual([]);
});

test('shader code comes with the helper functions it calls', async ({ page }) => {
  const errors = await open(page);
  await page.getByRole('tab', { name: /Symbolic/ }).click();
  const [glsl, wgsl] = [page.locator('.mo-shader').first(), page.locator('.mo-shader').last()];
  await page.locator('[data-expr]').fill('(x + 1)^3');
  await expect(glsl).toHaveText(/^float mx_powi\([\s\S]*\}\s+mx_powi\(\(x \+ 1\.0\), 3\)$/);
  await expect(wgsl).toHaveText(/^fn mx_powi\([\s\S]*\}\s+mx_powi\(\(x \+ 1\.0\), 3\)$/);
  await page.locator('[data-expr]').fill('x^2');
  await expect(glsl).toHaveText('(x * x)');
  expect(errors).toEqual([]);
});

test('send to Domable hands over the function and its derivative', async ({ page }) => {
  const errors = await open(page);
  await page.getByRole('tab', { name: /Symbolic/ }).click();
  await page.locator('[data-expr]').fill('x^2');
  await expect(page.locator('.pg-math .mo-kv').filter({ hasText: 'WGSL' })).toContainText('2*x');
  await page.getByRole('button', { name: 'Send to Domable' }).click();
  await expect(page).toHaveURL(/#\/domable/);
  await expect(page.locator('math').first()).toBeVisible();
  expect(errors).toEqual([]);
});
