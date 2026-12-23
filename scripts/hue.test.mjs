import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STOPS, distance, pickHue, readHues, readSections } from './hue.mjs';

const hues = readHues();

test('every section has a hue, and every hue belongs to a section', () => {
  assert.deepEqual(Object.keys(hues).sort(), readSections().sort());
});

test('every hue is one of the shared stops', () => {
  for (const [section, hue] of Object.entries(hues)) {
    assert.ok(STOPS.includes(hue), `${section} uses ${hue}. Sections share the stops in scripts/hue.mjs: run \`npm run hue -- ${section}\`.`);
  }
});

test('distance goes the short way round the wheel', () => {
  assert.equal(distance(350, 10), 20);
  assert.equal(distance(10, 350), 20);
});

test('pickHue takes the least-used stop', () => {
  assert.equal(pickHue('m', { a: 0, b: 0, c: 120 }, [0, 120, 240]), 240);
  assert.equal(pickHue('m', { a: 0, b: 0, c: 120, d: 240, e: 240 }, [0, 120, 240]), 120);
});

test('pickHue breaks a tie by distance from the sidebar neighbours', () => {
  // `b` sits between `a` (0) and `c` (120).
  assert.equal(pickHue('b', { a: 0, c: 120 }, [30, 60, 240]), 240);
});

test('pickHue never runs out', () => {
  const all = { ...hues };
  for (let i = 0; i < 200; i++) all[`new-${i}`] = pickHue(`new-${i}`, all);
  const uses = STOPS.map((s) => Object.values(all).filter((h) => h === s).length);
  assert.ok(Math.max(...uses) - Math.min(...uses) <= 1, `uses per stop: ${uses}`);
});

test('the README hue table matches circuit-bridge.css', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const table = Object.fromEntries([...readme.matchAll(/^\|[^|]*\| `([\w-]+)\/` \| (\d+)°/gm)].map((m) => [m[1], Number(m[2])]));
  assert.deepEqual(table, hues, 'README.md "Structure" table: one row per section, with the hue from src/styles/circuit-bridge.css');
});
