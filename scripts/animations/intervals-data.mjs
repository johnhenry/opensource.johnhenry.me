// The data behind the interval animation: Allen's 13 relations from Interval#relation(), and free = work - busy from
// IntervalSet#difference().
//   node scripts/animations/intervals-data.mjs
import "temporal-polyfill/global";
import { Interval, IntervalSet, range } from "@johnhenry/temporals";

const D = Temporal.PlainDate.from;
const span = (start, days) => new Interval(D(start), D(start).add({ days }));

export const axis = range({ start: D("2026-01-01"), end: D("2026-01-15"), step: { days: 1 }, inclusive: true }).toArray();
/** The interval that stays where it is. */
export const b = span("2026-01-06", 4);

/** `a`, `days` long, at every start that changes its relation to `b`, from left to right. */
const slide = (days, starts) => starts.map((start) => span(start, days)).map((a) => ({ a, relation: a.relation(b) }));
export const relations = [
  ...slide(2, ["2026-01-02", "2026-01-04", "2026-01-05", "2026-01-06", "2026-01-07", "2026-01-08", "2026-01-09", "2026-01-10", "2026-01-12"]),
  ...slide(4, ["2026-01-06"]),
  ...slide(6, ["2026-01-04", "2026-01-05", "2026-01-06"]),
];

const T = Temporal.PlainDateTime.from;
const hours = (from, to) => new Interval(T(`2026-01-05T${from}`), T(`2026-01-05T${to}`));
const work = IntervalSet.from([hours("09:00", "12:00"), hours("13:00", "17:00")]);
const busy = IntervalSet.from([hours("09:30", "10:30"), hours("11:30", "14:00"), hours("16:00", "16:30")]);
export const algebra = {
  hours: range({ start: T("2026-01-05T09:00"), end: T("2026-01-05T17:00"), step: { hours: 1 }, inclusive: true }).toArray(),
  work, busy, free: work.difference(busy),
};

if (import.meta.main) {
  console.log("b", String(b));
  for (const { a, relation } of relations) console.log(String(a), relation);
  console.log(new Set(relations.map((r) => r.relation)).size, "different relations");
  for (const k of ["work", "busy", "free"]) console.log(k, String(algebra[k]), String(algebra[k].totalDuration()));
}
