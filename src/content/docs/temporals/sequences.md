---
title: "Ranges, sequences, and intervals"
description: "range, chunks, windows, Seq, Interval, IntervalSet, Schedule, calendar rounding, backoff, and DST helpers on @johnhenry/temporals."
sidebar:
  order: 4
---

Everything here comes from the package root, `@johnhenry/temporals`. The
examples on this page share these two lines:

```ts
import "temporal-polyfill/global"; // only where there is no native Temporal
const D = (s: string) => Temporal.PlainDate.from(s);
```

## `range`, `chunks`, `windows`

```ts
import { range, chunks, windows } from "@johnhenry/temporals";

range({ start: D("2026-01-31"), step: { months: 1 }, count: 3 }).map(String).toArray();
// ["2026-01-31", "2026-02-28", "2026-03-31"]

chunks({ start: D("2026-01-01"), end: D("2026-01-20"), by: { weeks: 1 } }).map(String).toArray();
// ["2026-01-01/2026-01-08", "2026-01-08/2026-01-15", "2026-01-15/2026-01-20"]

windows({ start: D("2026-01-01"), end: D("2026-01-06"), size: { days: 3 }, step: { days: 1 } })
  .map(String).toArray();
// ["2026-01-01/2026-01-04", "2026-01-02/2026-01-05", "2026-01-03/2026-01-06"]
```

| Function | Options |
| --- | --- |
| `range` | `start`, `step`, `end?`, `count?`, `inclusive?` (default `false`), `overflow?` (`"constrain"` or `"reject"`) |
| `chunks` | `start`, `end`, `by`, `partial?` (default `true`: keep the short last chunk) |
| `windows` | `start`, `end`, `size`, `step`, `partial?` (default `false`: full-width windows only) |

A negative `step` counts down, and `end` is then the lower bound. A `range` with
neither `end` nor `count` is infinite.

### Supported point types

| Type | `range`, `chunks`, `windows` | `recur` |
| --- | --- | --- |
| `PlainDate`, `PlainDateTime`, `ZonedDateTime` | yes | yes |
| `PlainTime` | yes | sub-daily `freq` only |
| `PlainYearMonth`, `Instant` | yes | no |

`cron` always produces `ZonedDateTime`. `PlainMonthDay` is not supported, because
it has no order.

## `Seq`

The generators return a `Seq`: lazy, and re-iterable, so you can consume it more
than once.

```ts
import { Seq } from "@johnhenry/temporals";

const q = Seq.of(1, 2, 3, 4);
q.takeWhile((n) => n < 3).toArray();  // [1, 2]
q.dropWhile((n) => n < 3).toArray();  // [3, 4]
q.concat([5]).toArray();              // [1, 2, 3, 4, 5]
q.pairwise().toArray();               // [[1, 2], [2, 3], [3, 4]]
q.tap((n) => console.log(n)).toArray(); // logs each value as it passes
q.first();                            // 1
q.at(2);                              // 3
q.count();                            // 4
```

`Seq.from(iterableOrFactory)` wraps any iterable, and `Seq.empty()` is empty.
It also has `map`, `filter`, `flatMap`, `take`, `drop`, `toArray`, `forEach`,
`reduce`, `find`, `some`, and `every`. Don't call `toArray` or `count` on an
infinite sequence.

### The `seq` builder

```ts
import { seq } from "@johnhenry/temporals";

seq(D("2026-01-01")).step({ days: 1 }).until(D("2026-01-04")).toArray().map(String);
// ["2026-01-01", "2026-01-02", "2026-01-03"]

seq(D("2026-01-01")).step({ days: 1 }).until(D("2026-01-15")).chunks({ weeks: 1 })
  .map(String).toArray();
// ["2026-01-01/2026-01-08", "2026-01-08/2026-01-15"]
```

`step` is required. `until(end)` excludes the end, `through(end)` includes it,
and there are also `count(n)`, `overflow(mode)`, `points()`, `intervals(by)`,
and `windows(size, step)`.

## `Interval` and `IntervalSet`

An `Interval` is the half-open span `[start, end)`.

```ts
import { Interval, IntervalSet } from "@johnhenry/temporals";

const jan = Interval.from("2026-01-01/2026-02-01");
const feb = Interval.from("2026-02-01/2026-03-01");
const mid = Interval.from("2026-01-10/2026-01-20");

jan.encloses(mid);            // true
jan.abuts(feb);               // true
jan.overlaps(feb);            // false
jan.relation(feb);            // "meets"
jan.toDuration().toString();  // "P31D"
jan.points({ weeks: 1 }).count(); // 5

const set = IntervalSet.from([jan, feb]); // merges into one span
set.contains(D("2026-02-15"));            // true
set.difference(IntervalSet.from([mid])).toString();
// "2026-01-01/2026-01-10, 2026-01-20/2026-03-01"

IntervalSet.empty().isEmpty;  // true
```

<details open>
<summary>Animation: the 13 relations, and free = work − busy</summary>

<picture>
<source media="(prefers-reduced-motion: reduce)" srcset="/temporals/intervals-still.png" width="800" height="900" />
<img src="/temporals/intervals.gif" width="800" height="450" loading="lazy" alt="Interval a moves along the days past interval b, 6 to 10 January. a.relation(b) is in turn before, meets, overlaps, starts, during, finishes, overlappedBy, metBy, after, equals, finishedBy, contains and startedBy. Then work, 09:00 to 12:00 and 13:00 to 17:00, minus busy, 09:30 to 10:30, 11:30 to 14:00 and 16:00 to 16:30, leaves free 09:00 to 09:30, 10:30 to 11:30, 14:00 to 16:00 and 16:30 to 17:00, four hours in total." />
</picture>

[Move the intervals yourself](/temporals/concepts/#two-intervals).

</details>

`Interval` also has `contains`, `intersection`, and `isEmpty`. `IntervalSet` has
`union`, `intersection`, `gaps`, `totalDuration`, and `.intervals`.
[Business time](/temporals/business/) covers `conflicts` and free/busy work.

## `Schedule`

A `Schedule` answers "when next?". It computes occurrences and runs nothing.

```ts
import { Schedule, range } from "@johnhenry/temporals";

const secondTuesday = Schedule.rule({
  start: D("2026-01-01"), freq: "monthly", byWeekday: [{ weekday: "TU", nth: 2 }],
});
secondTuesday.next(D("2026-01-13"))?.toString(); // "2026-02-10"

const weekly = Schedule.range({ start: D("2026-01-01"), step: { weeks: 1 } });
weekly.between(D("2026-01-01"), D("2026-01-15")).map(String);
// ["2026-01-01", "2026-01-08"]

const everyTenDays = Schedule.of((from: Temporal.PlainDate) =>
  range({ start: from, step: { days: 10 }, count: 3 }));
everyTenDays.occurrences(D("2026-01-01")).map(String).toArray();
// ["2026-01-01", "2026-01-11", "2026-01-21"]
```

`next` and `nextN` look strictly after the value you pass. `occurrences`
includes it. `between` excludes the end unless you pass
`{ inclusiveEnd: true }`. For cron, use
[`cronSchedule`](/temporals/cron/#next--previous-occurrences-bridge-into-schedule).

### Store a schedule as JSON

`JSON.stringify` writes a schedule made from a rule, a range, or a cron
expression, and `Schedule.fromJSON` rebuilds the first two:

```ts
import { Schedule } from "@johnhenry/temporals";

const text = JSON.stringify(Schedule.rule({ start: D("2026-01-01"), freq: "weekly" }));
Schedule.fromJSON(JSON.parse(text)).next(D("2026-01-01"))?.toString(); // "2026-01-08"
```

For a cron schedule, use `scheduleFromJSON` from `@johnhenry/temporals/cron`,
which reads all three. A `Schedule.of(fn)` schedule is a function, so
`JSON.stringify` throws a `TypeError` for it.

## Calendar rounding

```ts
import {
  startOf, endOf, quarterOf, fiscalQuarterOf, fiscalYearOf, isoWeekOf,
} from "@johnhenry/temporals";

startOf(D("2026-03-18"), "month").toString();                  // "2026-03-01"
endOf(D("2026-03-18"), "month").toString();                    // "2026-04-01"
startOf(D("2026-03-18"), "week").toString();                   // "2026-03-16"
startOf(D("2026-03-18"), "week", { weekStart: "SU" }).toString(); // "2026-03-15"

quarterOf(D("2026-11-15"));              // 4
fiscalQuarterOf(D("2026-11-15"), 10);    // 1, for a year that starts in October
fiscalYearOf(D("2026-11-15"), 10);       // 2027
isoWeekOf(D("2027-01-01"));              // { year: 2026, week: 53 }

// The fiscal year and quarter around a date, for a year that starts in October
startOf(D("2026-05-17"), "fiscalYear", { fiscalStartMonth: 10 }).toString();    // "2025-10-01"
endOf(D("2026-05-17"), "fiscalYear", { fiscalStartMonth: 10 }).toString();      // "2026-10-01"
startOf(D("2026-05-17"), "fiscalQuarter", { fiscalStartMonth: 10 }).toString(); // "2026-04-01"
```

The units are `year`, `fiscalYear`, `quarter`, `fiscalQuarter`, `month`, `week`,
`day`, `hour`, `minute`, and `second`. `endOf` is the exclusive end: the start of the next unit. `truncate`
is another name for `startOf`.

## `backoff`

Retry delays as a lazy sequence of `Temporal.Duration`.

```ts
import { backoff } from "@johnhenry/temporals";

backoff({ base: 100, attempts: 4 }).map(String).toArray();
// ["PT0.1S", "PT0.2S", "PT0.4S", "PT0.8S"]

backoff({ base: { seconds: 1 }, factor: 3, max: { seconds: 10 }, attempts: 4 })
  .map(String).toArray();
// ["PT1S", "PT3S", "PT9S", "PT10S"]
```

| Option | Meaning |
| --- | --- |
| `base` | First delay: milliseconds, or a duration-like |
| `factor` | Growth per attempt (default 2; 1 is constant) |
| `max` | Upper bound for one delay |
| `jitter` | `"none"` (default), `"full"` (0 to the delay), `"equal"` (half the delay to the delay) |
| `attempts` | Number of delays; omit for an infinite sequence |
| `random` | Random source for jitter (default `Math.random`) |

<details open>
<summary>Animation: the delays on axes, without and with jitter</summary>

<picture>
<source media="(prefers-reduced-motion: reduce)" srcset="/temporals/backoff-still.png" width="800" height="1350" />
<img src="/temporals/backoff.gif" width="800" height="450" loading="lazy" alt="With a base of 1 second and a max of 30 seconds, the seven delays are 1, 2, 4, 8, 16, 30 and 30 seconds. With jitter full, the delays of eight clients are spread from 0 to that delay; with jitter equal, from half of it to all of it." />
</picture>

[Change the settings yourself](/temporals/concepts/#backoff).

</details>

## DST helpers

```ts
import {
  isDST, dstSavingsNanoseconds, nextTransition, previousTransition, transitionsBetween,
} from "@johnhenry/temporals";

const july = Temporal.ZonedDateTime.from("2026-07-01T00:00[America/New_York]");

isDST(july);                   // true
dstSavingsNanoseconds(july);   // 3600000000000
previousTransition(july)?.toString(); // "2026-03-08T03:00:00-04:00[America/New_York]"
nextTransition(july)?.toString();     // "2026-11-01T01:00:00-05:00[America/New_York]"

transitionsBetween(
  Temporal.ZonedDateTime.from("2026-01-01T00:00[America/New_York]"),
  Temporal.ZonedDateTime.from("2027-01-01T00:00[America/New_York]"),
).length; // 2
```

`dstSavingsNanoseconds` is the offset minus the lowest offset of that year.
`isDST` is true when it is above zero.
