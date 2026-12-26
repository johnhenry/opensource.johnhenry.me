// The data behind /temporals/concepts/: every date, time, relation and delay on that page comes from @johnhenry/temporals.
// Needs a global Temporal (native, or temporal-polyfill/global) by the time a function is called.
import { Interval, IntervalSet, backoff, range, recur, recurFromString } from '@johnhenry/temporals';
import { WorkingHours, meetingSlots } from '@johnhenry/temporals/business';
import { FIELDS, defaults } from './params.mjs';

const day = (text) => Temporal.PlainDate.from(text);
const until = (seq, end) => seq.takeWhile((d) => Temporal.PlainDate.compare(d, end) < 0).toArray();

function rrule({ start, freq, interval, days, pick, count }) {
  const from = day(start);
  // The library finds this out by looking at 10,000 weeks, which takes a second or two with the polyfill.
  if (freq === 'WEEKLY' && days.length && pick > days.length) {
    throw new RangeError(`No week has day number ${pick} of ${days.join(', ')}.`);
  }
  // A position needs days to choose from.
  const parts = [`FREQ=${freq}`, interval > 1 && `INTERVAL=${interval}`, days.length && `BYDAY=${days}`].filter(Boolean);
  const allowedRule = parts.join(';');
  const rule = [...parts, days.length && pick && `BYSETPOS=${pick}`, `COUNT=${count}`].filter(Boolean).join(';');
  const result = recurFromString(rule, from).toArray();
  const months = [...new Map(result.map((d) => [d.toString().slice(0, -3), d.with({ day: 1 })])).values()];
  const last = months.at(-1)?.add({ months: 1 });
  const allowed = last ? until(recurFromString(allowedRule, from), last).filter((d) => months.some((m) => m.equals(d.with({ day: 1 })))) : [];
  return { from, rule, allowedRule, picks: Boolean(days.length && pick), result, months, allowed };
}

const FIRST = '2026-01-01';
const span = (from, days) => new Interval(day(FIRST).add({ days: from }), day(FIRST).add({ days: from + days }));

function intervals({ aFrom, aDays, bFrom, bDays }) {
  const a = span(aFrom, aDays), b = span(bFrom, bDays);
  const [setA, setB] = [a, b].map((i) => IntervalSet.from([i]));
  const { aFrom: f, aDays: d } = FIELDS.intervals;
  return {
    axis: range({ start: day(FIRST), step: { days: 1 }, count: f.max + d.max + 1 }).toArray(),
    a, b, relation: a.relation(b), inverse: b.relation(a),
    union: setA.union(setB), intersection: setA.intersection(setB), aMinusB: setA.difference(setB), bMinusA: setB.difference(setA),
  };
}

/** A setting for every relation that some a has to `b`: the a that is most like b in length, then nearest to it. */
export function relationSettings({ bFrom, bDays } = defaults('intervals')) {
  const { aFrom: f, aDays: d } = FIELDS.intervals;
  const b = span(bFrom, bDays);
  const found = new Map();
  for (let aFrom = f.min; aFrom <= f.max; aFrom++) {
    for (let aDays = d.min; aDays <= d.max; aDays++) {
      const relation = span(aFrom, aDays).relation(b);
      const cost = Math.abs(aDays - bDays) * 100 + Math.abs(aFrom - bFrom);
      if (!(found.get(relation)?.cost <= cost)) found.set(relation, { relation, cost, set: { aFrom, aDays, bFrom, bDays } });
    }
  }
  return [...found.values()].sort((x, y) => x.set.aFrom - y.set.aFrom || x.set.aDays - y.set.aDays).map(({ relation, set }) => ({ relation, set }));
}

const hour = (n) => `${String(n).padStart(2, '0')}:00`;
function meeting(p) {
  const date = day(p.date);
  const people = [1, 2].map((n) => {
    const timeZone = p[`zone${n}`];
    const at = date.toZonedDateTime({ timeZone, plainTime: hour(p[`busyAt${n}`]) });
    const minutes = Number(p[`busy${n}`]);
    const window = [hour(p[`from${n}`]), hour(p[`to${n}`])];
    return { timeZone, window, hours: new WorkingHours({ windows: [window] }), busy: IntervalSet.from(minutes ? [new Interval(at, at.add({ minutes }))] : []) };
  });
  const midnight = (d) => d.toZonedDateTime(people[0].timeZone);
  const within = new Interval(midnight(date), midnight(date.add({ days: 1 })));
  const duration = { minutes: Number(p.minutes) };
  return {
    within, duration,
    ticks: range({ start: within.start, end: within.end, step: { hours: 3 }, inclusive: true }).toArray(),
    people: people.map((q) => ({ ...q, work: q.hours.intervalsBetween(within.start.withTimeZone(q.timeZone), within.end.withTimeZone(q.timeZone)) })),
    slots: meetingSlots({ participants: people, within, duration }),
  };
}

const FREQ = { days: 'daily', weeks: 'weekly', months: 'monthly', years: 'yearly' };
function anchor({ start, unit, step, count }) {
  const from = day(start), by = { [unit]: step };
  const ranged = range({ start: from, step: by, count }).toArray();
  const chained = [from];
  while (chained.length < count) chained.push(chained.at(-1).add(by));
  const rule = { start: from, freq: FREQ[unit], interval: step, until: ranged.at(-1) };
  return { from, by, count, freq: FREQ[unit], ranged, chained, recurred: recur(rule).toArray() };
}

/** mulberry32: a small seeded random source, so that a link shows the same picture. */
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const CLIENTS = 8;
function delays({ base, factor, max, attempts, jitter, seed }) {
  const options = { base: { seconds: base }, factor: Number(factor), max: { seconds: max }, attempts };
  const seconds = (seq) => seq.map((d) => d.total('seconds')).toArray();
  return {
    options, jitter,
    plain: seconds(backoff(options)),
    clients: jitter === 'none' ? [] : Array.from({ length: CLIENTS }, (_, i) => seconds(backoff({ ...options, jitter, random: seeded(seed * 1000 + i) }))),
  };
}

export const compute = { rrule, intervals, meeting, anchor, backoff: delays };
