// Docs sections and Orrery planets link to each other through orrery/src/registry.ts. These tests fail when a link is missing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { playgrounds, PKG_DOCS, planetsFor } from '../src/lib/planets.mjs';

const DOCS = 'src/content/docs';
const sections = readdirSync(DOCS, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
const ids = new Set(playgrounds.map((p) => p.id));

/** Sections whose library no planet uses. Adding a planet for one? Remove it here. */
const NO_PLANET = ['canvas-fx', 'combinatorics', 'sigil', 'sitefile', 'webwire'];
/** Packages with nothing to show: types only. */
const TYPES_ONLY = ['@johnhenry/aimatey-types'];

test('every docs section links to a planet, or is listed as having none', () => {
  const without = sections.filter((s) => { const { own, also } = planetsFor(s); return !own.length && !also.length; });
  assert.deepEqual(without, NO_PLANET, 'list the package in a planet\'s `pkg` or `secondaryPkgs` in orrery/src/registry.ts, or add the section to NO_PLANET');
});

test('every package a planet lists has a docs section', () => {
  for (const p of playgrounds) {
    for (const pkg of [p.pkg, ...(p.secondaryPkgs ?? [])]) {
      assert.ok(sections.includes(PKG_DOCS[pkg]), `${p.id}: ${pkg} has no docs section in PKG_DOCS (orrery/src/registry.ts)`);
    }
  }
});

/** The @johnhenry packages a planet's module imports, including through its helper modules. */
function imports(file, seen = new Set(), found = new Set()) {
  if (seen.has(file) || !existsSync(file)) return found;
  seen.add(file);
  for (const [, spec] of readFileSync(file, 'utf8').matchAll(/(?:\bfrom|\bimport\(|^import)\s*['"]([^'"]+)['"]/gm)) {
    const pkg = /^@(?:johnhenry|erisera-code)\/[a-z0-9-]+/.exec(spec)?.[0];
    if (pkg) found.add(pkg);
    else if (/^\.\/[\w-]+$/.test(spec)) imports(join(dirname(file), `${spec}.ts`), seen, found);
  }
  return found;
}

test('every package a planet imports is listed on it', () => {
  const gaps = {};
  for (const p of playgrounds) {
    if (p.id === 'tester') continue; // runs a suite against nearly every library, which is not a demo of each
    const listed = [p.pkg, ...(p.secondaryPkgs ?? []), ...TYPES_ONLY];
    const missing = [...imports(`orrery/src/playgrounds/${p.id}.ts`)].filter((k) => !listed.includes(k));
    if (missing.length) gaps[p.id] = missing;
  }
  assert.deepEqual(gaps, {}, 'add these to the planet\'s secondaryPkgs in orrery/src/registry.ts');
});

test('every planet named in the docs exists', () => {
  for (const f of globSync(`${DOCS}/**/*.{md,mdx}`)) {
    const text = readFileSync(f, 'utf8');
    const named = [/^---\n[\s\S]*?^planet:\s*(\S+)[\s\S]*?\n---/m.exec(text)?.[1], ...[...text.matchAll(/\/orrery\/#\/([\w-]+)/g)].map((m) => m[1])];
    for (const id of named.filter(Boolean)) assert.ok(ids.has(id) || id === 'settings', `${f}: no planet "${id}"`);
  }
});
