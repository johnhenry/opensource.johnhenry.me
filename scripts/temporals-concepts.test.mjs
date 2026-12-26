// The Concepts page of temporals (src/lib/temporals-concepts): the code it shows gives the result it draws, for many settings,
// and nothing from a link gets in that does not fit.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as temporals from '@johnhenry/temporals';
import * as business from '@johnhenry/temporals/business';
import { compute, relationSettings } from '../src/lib/temporals-concepts/model.mjs';
import { FIELDS, defaults, format, parse, read, write } from '../src/lib/temporals-concepts/params.mjs';
import { controls, esc, output } from '../src/lib/temporals-concepts/view.mjs';

const json = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const unescape = (html) => html.replace(/<[^>]*>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n));

/** Settings to try: every option of every field, one at a time, and mixed ones. */
function* settings(name) {
  const values = (f) => f.type === 'int' ? Array.from({ length: f.max - f.min + 1 }, (_, i) => f.min + i)
    : f.type === 'one' ? f.options.map(([v]) => v)
    : f.type === 'date' ? ['1970-01-01', '2024-02-29', '2026-03-08', '2026-10-25', '2026-12-31', '2099-12-31']
    : [[], ['MO'], ['SA', 'SU'], f.options.map(([v]) => v)];
  const fields = Object.entries(FIELDS[name]);
  yield defaults(name);
  for (const [key, field] of fields) for (const v of values(field)) yield { ...defaults(name), [key]: v };
  let n = 7;
  const next = (size) => (n = (n * 48271) % 2147483647) % size;
  for (let i = 0; i < 40; i++) yield Object.fromEntries(fields.map(([key, f]) => { const all = values(f); return [key, all[next(all.length)]]; }));
}
const noResult = (text) => text.includes('No result.');

for (const name of Object.keys(FIELDS)) {
  test(`${name}: every setting draws something sound`, () => {
    for (const p of settings(name)) {
      const { text, html } = output(name, p), at = JSON.stringify(p);
      assert.doesNotMatch(text + html, /NaN|undefined|Infinity|\[object/, at);
      for (const [, n] of html.matchAll(/(?:left|width|bottom|height):(-?[\d.]+)%/g)) assert.ok(+n >= 0 && +n <= 100, `${n}% ${at}`);
      if (noResult(text)) assert.equal(name, 'rrule', at);
      else assert.match(html, /<pre class="tc-code">/, at);
    }
  });
}

/** Run the code that the page shows, and give the value of its last expression. */
function run(name, p) {
  const code = unescape(output(name, p).html.match(/<pre[^>]*>([\s\S]*)<\/pre>/)[1]).trim();
  const names = { ...temporals, ...business };
  const last = code.split('\n').findLastIndex((line) => /^\w/.test(line));
  const lines = code.split('\n');
  lines[last] = `return ${lines[last]}`;
  return new Function(...Object.keys(names), lines.join('\n'))(...Object.values(names));
}
const shown = { rrule: (m) => m.result, meeting: (m) => m.slots.map(({ start, end }) => [start, end]), anchor: (m) => m.recurred };
for (const [name, pick] of Object.entries(shown)) {
  test(`${name}: the code shown gives the drawn result`, () => {
    for (const p of settings(name)) {
      if (noResult(output(name, p).text)) continue;
      const got = run(name, p);
      assert.deepEqual((name === 'meeting' ? got.map(({ start, end }) => [start, end]) : got).map(String), pick(compute[name](p)).map(String), JSON.stringify(p));
    }
  });
}
test('backoff: the code shown gives the drawn delays', () => {
  for (const p of settings('backoff')) {
    const got = run('backoff', { ...p, jitter: 'none' }).map((d) => d.total('seconds'));
    assert.deepEqual(got, compute.backoff(p).plain);
    for (const client of compute.backoff(p).clients) client.forEach((s, i) => assert.ok(s >= 0 && s <= got[i]));
  }
});

test('rrule: only a rule that the library finds no date for is refused', () => {
  const refused = [];
  for (const days of [['MO'], ['MO', 'TU'], ['MO', 'TU', 'WE', 'TH', 'FR']]) {
    for (const [pick] of FIELDS.rrule.pick.options) {
      const p = { ...defaults('rrule'), freq: 'WEEKLY', days, pick };
      if (!noResult(output('rrule', p).text)) continue;
      refused.push(`${days.length}/${pick}`);
      assert.throws(() => temporals.recurFromString(`FREQ=WEEKLY;BYDAY=${days};BYSETPOS=${pick};COUNT=1`, Temporal.PlainDate.from(p.start)).toArray(), /no occurrences/);
    }
  }
  assert.deepEqual(refused, ['1/2', '1/3', '1/4', '1/5', '2/3', '2/4', '2/5']);
});

test('the sliders of the intervals show the day that is drawn', () => {
  for (const [key, side] of [['aFrom', 'a'], ['bFrom', 'b']]) {
    for (let v = FIELDS.intervals[key].min; v <= FIELDS.intervals[key].max; v++) {
      const drawn = compute.intervals({ ...defaults('intervals'), [key]: v })[side].start;
      assert.equal(FIELDS.intervals[key].text(v), drawn.toLocaleString('en-US', { month: 'short', day: 'numeric' }));
    }
  }
});

test('the buttons cover all thirteen relations', () => {
  const found = relationSettings();
  assert.equal(found.length, 13);
  assert.equal(new Set(found.map((f) => f.relation)).size, 13);
  for (const { relation, set } of found) assert.equal(output('intervals', set).pressed, relation);
});

test('a link value is taken by type, or not at all', () => {
  const { rrule, meeting } = FIELDS;
  for (const bad of ['', '0', '7', '1e0', ' 3', '-1', '3.0', '0x3', '<b>', null, undefined, 3]) assert.equal(parse(rrule.count, bad), undefined, String(bad));
  assert.equal(parse(rrule.count, '6'), 6);
  for (const bad of ['2026-02-30', '1969-12-31', '2100-01-01', '2026-1-1', '2026-01-01T00:00', '+002026-01-01', '']) assert.equal(parse(rrule.start, bad), undefined, bad);
  assert.equal(parse(rrule.start, '2024-02-29'), '2024-02-29');
  assert.deepEqual(parse(rrule.days, 'FR,MO,MO'), ['MO', 'FR']);
  assert.deepEqual(parse(rrule.days, ''), []);
  assert.equal(parse(rrule.days, 'MO,XX'), undefined);
  for (const bad of ['constructor', '__proto__', 'Europe/Paris', 'europe/berlin']) assert.equal(parse(meeting.zone1, bad), undefined, bad);
});

test('settings survive a round trip through an address, and foreign parameters stay', () => {
  for (const name of Object.keys(FIELDS)) {
    for (const p of settings(name)) {
      const query = new URLSearchParams('x=1');
      write(query, name, p);
      assert.deepEqual(read(name, (key) => query.get(`${name}.${key}`)), p);
      write(query, name, defaults(name));
      assert.equal(String(query), 'x=1');
    }
  }
});

test('the same settings give the same link, whatever was changed first', () => {
  const steps = [['rrule', { days: ['FR'] }], ['rrule', { days: ['FR'], pick: '-1' }], ['rrule', { days: ['TU'], pick: '-1' }], ['backoff', { base: 2 }], ['rrule', { days: ['FR'], pick: '-1' }]];
  for (const order of [steps, [steps[3], steps[4]], [steps[4], steps[3]]]) {
    const query = new URLSearchParams('z=1&backoff.x=2&a=3');
    for (const [name, change] of order) write(query, name, { ...defaults(name), ...change });
    assert.equal(String(query), 'z=1&backoff.x=2&a=3&rrule.days=FR&rrule.pick=-1&backoff.base=2');
  }
});

test('text is always escaped, also where only known values are expected', () => {
  const bad = `"><img src=x onerror='1'>&`;
  assert.equal(unescape(esc(bad)), bad);
  assert.doesNotMatch(esc(bad), /[<>"']/);
  for (const [name, fields] of Object.entries(FIELDS)) {
    for (const [key, field] of Object.entries(fields)) {
      const p = { ...defaults(name), [key]: field.type === 'some' ? [bad] : bad };
      assert.doesNotMatch(output(name, p).text + output(name, p).html + controls(name, p), /<img/, `${name}.${key}`);
    }
  }
  assert.equal(format(['MO', 'FR']), 'MO,FR');
});

test('the page computes with the version that the site says is current', () => {
  const { version } = json('../package-lock.json').packages['node_modules/@johnhenry/temporals'];
  assert.equal(version, json('../src/data/package-versions.json').packages['@johnhenry/temporals'].npm);
});
