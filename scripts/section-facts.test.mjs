// Facts for the hand-written wsh and browsermesh index pages: no released
// version of a @johnhenry package is typed into prose. Versions come from
// src/data/package-versions.json through <PkgVersion />.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(fileURLToPath(new URL(p, root)), 'utf8');
const versions = JSON.parse(read('src/data/package-versions.json')).packages;

const PAGES = ['src/content/docs/wsh/index.mdx', 'src/content/docs/browsermesh/index.mdx'];

// x.y.z tokens that state a released version. Not flagged: peer-range floors
// (`>=0.2.0`, `^1.2.3`), 0.0.0, and the dead package's last release.
export function findTypedVersions(text) {
  const hits = [];
  text.split('\n').forEach((line, i) => {
    for (const m of line.matchAll(/(?<![\d.\w-])(?<pre>[>=<^~]*)\d+\.\d+\.\d+(?![\d.]*\w)/g)) {
      if (m.groups.pre) continue;
      if (m[0] === '0.0.0') continue;
      if (m[0] === '0.1.1' && line.includes('wsh-upon-star')) continue;
      hits.push({ line: i + 1, text: m[0] });
    }
    for (const m of line.matchAll(/rust-v\d+\.\d+\.\d+/g)) hits.push({ line: i + 1, text: m[0] });
  });
  return hits;
}

test('findTypedVersions catches a stale version and ignores ranges', () => {
  assert.deepEqual(findTypedVersions('| `pod` | 0.6.0 |').map((h) => h.text), ['0.6.0']);
  assert.deepEqual(findTypedVersions('describe npm 0.67.0 and rust-v0.32.0').map((h) => h.text), ['0.67.0', 'rust-v0.32.0']);
  assert.deepEqual(findTypedVersions('`primitives` `>=0.2.0`, engines `>=26.0.0`'), []);
});

for (const page of PAGES) {
  test(`${page}: no released version typed in prose`, () => {
    assert.deepEqual(findTypedVersions(read(page)), []);
  });

  test(`${page}: every <PkgVersion pkg> is in package-versions.json`, () => {
    for (const m of read(page).matchAll(/<PkgVersion\s+pkg="([^"]+)"/g)) {
      assert.ok(versions[m[1]]?.npm, `${m[1]} missing from src/data/package-versions.json`);
    }
  });
}

test('wsh index renders its own version and links browsermesh', () => {
  const t = read(PAGES[0]);
  assert.match(t, /<PkgVersion\s+pkg="@johnhenry\/wsh"/);
  assert.match(t, /\]\(\/browsermesh\/\)/);
  assert.doesNotMatch(t, /now deprecated/);
});

test('browsermesh index renders all of its packages from the data file and links wsh', () => {
  const t = read(PAGES[1]);
  const listed = new Set([...t.matchAll(/<PkgVersion\s+pkg="([^"]+)"/g)].map((m) => m[1]));
  const expected = Object.keys(versions).filter((n) => n.startsWith('@johnhenry/browsermesh-'));
  for (const n of expected) assert.ok(listed.has(n), `${n} version not rendered`);
  assert.match(t, /\]\(\/wsh\/\)/);
  assert.doesNotMatch(t, /What changed since these pages were last written/);
});
