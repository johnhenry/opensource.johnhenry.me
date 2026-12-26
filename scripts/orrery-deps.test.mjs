// The Orrery's @johnhenry dependency ranges against the versions the docs describe (src/data/package-versions.json).
// A planet that runs an older release than its docs page is listed in HELD_BACK with the reason; the test fails when a
// range falls behind without an entry, and when an entry is no longer needed. A planet may run a newer release than the docs
// page describes: the page follows with `npm run sync:versions` and its own review.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const orrery = JSON.parse(readFileSync('orrery/package.json', 'utf8'));
const { packages } = JSON.parse(readFileSync('src/data/package-versions.json', 'utf8'));
const ranges = { ...orrery.dependencies, ...orrery.optionalDependencies, ...orrery.devDependencies };

/** Packages the Orrery keeps on an older release, and why. Remove the entry with the bump. */
export const HELD_BACK = {
  '@johnhenry/browsermesh-pod': 'breaking; orrery/src/bus.ts uses the pod for every cross-tab handoff',
  '@johnhenry/browsermesh-primitives': 'moves with browsermesh-pod',
  '@johnhenry/math-plus-mcp': '0.4.1 has no browser entry: it imports node:url, node:fs and node:path, so the build fails',
};

const parse = (v) => v.split('-')[0].split('.').map(Number);
const cmp = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
/** Does `version` satisfy the caret range `^a.b.c` or the exact pin `a.b.c`? Null for any other kind of range. */
export function satisfiesCaret(range, version) {
  const m = /^(\^?)(\d+\.\d+\.\d+)$/.exec(range);
  if (!m) return null;
  const base = parse(m[2]);
  const v = parse(version);
  if (!m[1]) return cmp(v, base) === 0; // an exact pin
  if (cmp(v, base) < 0) return false;
  if (base[0] > 0) return v[0] === base[0];
  if (base[1] > 0) return v[0] === 0 && v[1] === base[1];
  return v[0] === 0 && v[1] === 0 && v[2] === base[2];
}

test('satisfiesCaret follows npm for 0.x ranges', () => {
  assert.equal(satisfiesCaret('^1.2.3', '1.9.0'), true);
  assert.equal(satisfiesCaret('^1.2.3', '2.0.0'), false);
  assert.equal(satisfiesCaret('^0.2.1', '0.2.9'), true);
  assert.equal(satisfiesCaret('^0.2.1', '0.3.0'), false);
  assert.equal(satisfiesCaret('^0.0.1', '0.0.2'), false);
  assert.equal(satisfiesCaret('^0.0.1', '0.0.1'), true);
  assert.equal(satisfiesCaret('0.0.1', '0.0.1'), true);
  assert.equal(satisfiesCaret('0.0.1', '0.0.2'), false);
  assert.equal(satisfiesCaret('>=1', '1.0.0'), null);
});

/** Is the range on an older line than `version`? A range that starts above it is ahead, not behind. Null as in satisfiesCaret. */
export function isBehind(range, version) {
  const ok = satisfiesCaret(range, version);
  return ok === null ? null : !ok && cmp(parse(range.replace('^', '')), parse(version)) < 0;
}

test('isBehind tells an older range from a newer one', () => {
  assert.equal(isBehind('^0.2.0', '0.3.0'), true);
  assert.equal(isBehind('^0.3.0', '0.2.9'), false);
  assert.equal(isBehind('^0.2.1', '0.2.0'), false);
  assert.equal(isBehind('0.1.0', '0.2.0'), true);
  assert.equal(isBehind('^0.2.0', '0.2.4'), false);
  assert.equal(isBehind('>=1', '1.0.0'), null);
});

const tracked = Object.entries(ranges).filter(([name]) => name.startsWith('@johnhenry/') && packages[name]?.npm);

test('every @johnhenry range in orrery/package.json is not behind the version the docs describe, or is held back with a reason', () => {
  assert.ok(tracked.length > 40, 'expected the Orrery to depend on more than 40 tracked packages');
  const behind = [];
  for (const [name, range] of tracked) {
    const old = isBehind(range, packages[name].npm);
    assert.notEqual(old, null, `${name}: "${range}" is not a caret range or an exact version`);
    if (old && !HELD_BACK[name]) behind.push(`${name} ${range} (docs: ${packages[name].npm})`);
  }
  assert.deepEqual(behind, [], 'bump the range in orrery/package.json, or add the package to HELD_BACK with the reason');
});

test('HELD_BACK lists only packages that are really behind', () => {
  for (const name of Object.keys(HELD_BACK)) {
    assert.ok(ranges[name], `${name} is in HELD_BACK but the Orrery does not depend on it`);
    assert.ok(packages[name]?.npm, `${name} is in HELD_BACK but has no entry in package-versions.json`);
    assert.equal(isBehind(ranges[name], packages[name].npm), true, `${name} ${ranges[name]} is not behind ${packages[name].npm}: remove it from HELD_BACK`);
  }
});
