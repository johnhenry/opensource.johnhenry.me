import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildImportMap, resolveEntry, scanImports, splitSpecifier } from './lib/cdn-map.mjs';
import { cdnState, comboKey, identifier, mergedImportMap } from '../src/lib/install-snippets.mjs';

test('resolveEntry prefers the browser condition, then import/default', () => {
  const pj = { exports: { '.': { browser: { default: './b.js' }, types: './x.d.ts', default: './n.js' }, './sub': { import: './s.mjs', require: './s.cjs' } } };
  assert.equal(resolveEntry(pj, '.'), './b.js');
  assert.equal(resolveEntry(pj, './sub'), './s.mjs');
  assert.equal(resolveEntry(pj, './nope'), null);
});

test('resolveEntry handles subpath patterns and packages without exports', () => {
  assert.equal(resolveEntry({ exports: { './*': './src/*' } }, './a/b.mjs'), './src/a/b.mjs');
  assert.equal(resolveEntry({ module: './m.js', main: './c.js' }, '.'), './m.js');
  assert.equal(resolveEntry({ exports: './only.js' }, '.'), './only.js');
});

test('splitSpecifier splits scoped and unscoped names', () => {
  assert.deepEqual(splitSpecifier('@johnhenry/mport/node'), { name: '@johnhenry/mport', subpath: './node' });
  assert.deepEqual(splitSpecifier('dompurify'), { name: 'dompurify', subpath: '.' });
});

test('scanImports separates static from dynamic imports and ignores strings', () => {
  const src = `import a from "x"; export { b } from './y.js'; const s = "import z from 'nope'"; await import("lazy");`;
  const { statics, dynamics } = scanImports(src);
  assert.deepEqual(statics.sort(), ['./y.js', 'x']);
  assert.deepEqual(dynamics, ['lazy']);
});

test('buildImportMap: a dependency with extensionless imports is mapped to its /+esm build; our own package is reported', async (t) => {
  const cdn = 'https://cdn.jsdelivr.net/npm';
  const files = {
    '@j/top@1.0.0/package.json': JSON.stringify({ type: 'module', exports: './index.js', dependencies: { noext: '2.0.0', plain: '3.0.0' } }),
    '@j/top@1.0.0/index.js': `export { a } from "noext"; export { p } from "plain"; export { l } from "./lib.js";`,
    '@j/top@1.0.0/lib.js': 'export const l = 1;',
    'noext@2.0.0/package.json': JSON.stringify({ module: './esm/index.js' }),
    'noext@2.0.0/esm/index.js': `export { a } from './a/utils';`,
    'plain@3.0.0/package.json': JSON.stringify({ type: 'module', main: './index.js' }),
    'plain@3.0.0/index.js': `export { p } from './p.js';`,
    'plain@3.0.0/p.js': 'export const p = 1;',
    '@j/bad@1.0.0/package.json': JSON.stringify({ type: 'module', exports: './index.js' }),
    '@j/bad@1.0.0/index.js': `export { x } from './x';`,
  };
  t.mock.method(globalThis, 'fetch', async (url) => {
    const body = files[String(url).slice(cdn.length + 1)];
    return new Response(body ?? '', { status: body === undefined ? 404 : 200 });
  });
  const top = await buildImportMap({ name: '@j/top', version: '1.0.0', specifiers: ['@j/top'] });
  assert.deepEqual(top.imports, { '@j/top': `${cdn}/@j/top@1.0.0/index.js`, noext: `${cdn}/noext@2.0.0/+esm`, plain: `${cdn}/plain@3.0.0/index.js` });
  assert.deepEqual(top.converted, ['noext']);
  assert.deepEqual(top.problems, []);

  const bad = await buildImportMap({ name: '@j/bad', version: '1.0.0', specifiers: ['@j/bad'] });
  assert.equal(bad.imports['@j/bad'], `${cdn}/@j/bad@1.0.0/index.js`);
  assert.match(bad.problems.join(), /extensionless relative import \.\/x/);
});

const data = {
  packages: {
    '@j/a': { status: 'ready', npm: '1.0.0', importMap: { imports: { '@j/a': 'A', dep: 'D1' } }, integrity: { A: 'sha384-a' } },
    '@j/b': { status: 'partial', npm: '2.0.0', importMap: { imports: { '@j/b': 'B', dep: 'D2' }, scopes: { 'S/': { '#x': 'X' } } } },
    '@j/n': { status: 'node', npm: '0.1.0' },
  },
  verified: { '@j/a@1.0.0 @j/b@2.0.0': { jsdelivr: true, esmsh: false, date: 'd' } },
};

test('mergedImportMap: first package wins, scopes kept, integrity only on request', () => {
  assert.deepEqual(mergedImportMap(['@j/a', '@j/b'], data), {
    imports: { '@j/a': 'A', dep: 'D1', '@j/b': 'B' },
    scopes: { 'S/': { '#x': 'X' } },
  });
  assert.deepEqual(mergedImportMap(['@j/a'], data, { integrity: true }).integrity, { A: 'sha384-a' });
});

test('cdnState shows only what was verified at these versions', () => {
  assert.equal(comboKey(['@j/b', '@j/a'], data), '@j/a@1.0.0 @j/b@2.0.0');
  const s = cdnState(['@j/b', '@j/a'], data);
  assert.equal(s.importMap, true);
  assert.equal(s.esmSh, false);
  assert.equal(cdnState(['@j/a'], data).importMap, false); // never verified alone
  assert.equal(cdnState(['@j/a', '@j/n'], data).importMap, false); // a Node-only package in the set
  const bumped = { ...data, packages: { ...data.packages, '@j/a': { ...data.packages['@j/a'], npm: '1.0.1' } } };
  assert.equal(cdnState(['@j/a', '@j/b'], bumped).importMap, false);
});

test('identifier makes a JS name from a specifier', () => {
  assert.equal(identifier('@johnhenry/window-algebra/browser'), 'windowAlgebraBrowser');
  assert.equal(identifier('@johnhenry/safe-fragment'), 'safeFragment');
});

test('esmShUrl pins transitive dependencies with ?deps= only when asked', async () => {
  const { esmShUrl, esmShImports } = await import('../src/lib/install-snippets.mjs');
  assert.equal(esmShUrl('@j/a', '1.0.0'), 'https://esm.sh/@j/a@1.0.0');
  assert.equal(esmShUrl('@j/a', '1.0.0', './react', ['zod@4.6.5']), 'https://esm.sh/@j/a@1.0.0/react?deps=zod@4.6.5');
  const pinned = { packages: { '@j/a': { npm: '1.0.0', esmShDeps: ['zod@4.6.5', 'x@1'] } } };
  assert.deepEqual(esmShImports(['@j/a'], pinned), [{ specifier: '@j/a', url: 'https://esm.sh/@j/a@1.0.0?deps=zod@4.6.5,x@1' }]);
});
