---
title: "Recurrence"
description: "recur on @johnhenry/temporals: rule options, RRULE strings, exclusions and extra dates, DST policy, splitSeries, and the fluent builder."
sidebar:
  order: 3
---

`recur(rule)` turns a rule into a lazy sequence of occurrences. The rule follows
a subset of RFC 5545 (the iCalendar `RRULE`). The occurrences have the same
Temporal type as `start`.

```ts
import "temporal-polyfill/global"; // only where there is no native Temporal
import { recur } from "@johnhenry/temporals";

recur({
  start: Temporal.PlainDate.from("2026-01-01"),
  freq: "monthly",
  byWeekday: ["MO", "TU", "WE", "TH", "FR"],
  bySetPos: [-1], // the last of those in each month
  count: 3,
}).map(String).toArray(); // ["2026-01-30", "2026-02-27", "2026-03-31"]
```

A rule with neither `count` nor `until` is infinite. Bound it with `.take(n)`.

## Options

| Option | RRULE part | Meaning |
| --- | --- | --- |
| `start` | `DTSTART` | Anchor and first candidate. `PlainDate`, `PlainDateTime`, or `ZonedDateTime` (`PlainTime` also works with a sub-daily `freq`) |
| `freq` | `FREQ` | `"yearly"`, `"monthly"`, `"weekly"`, `"daily"`, `"hourly"`, `"minutely"`, `"secondly"` |
| `interval` | `INTERVAL` | Every N periods (default 1) |
| `count` | `COUNT` | Stop after N occurrences |
| `until` | `UNTIL` | Stop at this value, inclusive |
| `byMonth` | `BYMONTH` | Months, 1 to 12 |
| `byWeekNo` | `BYWEEKNO` | ISO week numbers, negative from the end. `"yearly"` only; other frequencies throw |
| `byYearDay` | `BYYEARDAY` | Days of the year, negative from the end. Use with `"yearly"` |
| `byMonthDay` | `BYMONTHDAY` | Days of the month, negative from the end. Use with `"monthly"` or `"yearly"` |
| `byWeekday` | `BYDAY` | `"MO"` to `"SU"`, or `{ weekday: "TU", nth: 2 }` (`nth: -1` is the last) |
| `byHour`, `byMinute`, `bySecond` | `BYHOUR`, `BYMINUTE`, `BYSECOND` | Times of day. Need a `start` with a time |
| `bySetPos` | `BYSETPOS` | Pick positions from each period's matches, negative from the end. Not with sub-daily `freq` |
| `weekStart` | `WKST` | First day of the week for weekly rules (default `"MO"`) |
| `include` | `RDATE` | Extra occurrences to merge in |
| `exclude` | `EXDATE` | Occurrences to remove, matched by value |
| `dstGap` | | `"fire"` (default) or `"skip"`, for a `ZonedDateTime` wall time that does not exist |
| `dstOverlap` | | `"first"` (default) or `"second"`, for a wall time that happens twice |

Sub-daily frequencies (`"hourly"`, `"minutely"`, `"secondly"`) need a `start`
with a time, and treat the `by*` options as filters.

A rule that can never match, such as February 30 every year, throws a
`RangeError` instead of returning nothing.

Three cases in 0.3.0 give a wrong result without an error:

- `byMonthDay` is ignored with `freq: "weekly"`.
- `byYearDay` is ignored with `freq: "monthly"`.
- With `freq: "yearly"` and no `byMonth`, a numbered weekday such as
  `{ weekday: "MO", nth: 1 }` is counted in every month, not once a year
  ([issue #34](https://github.com/johnhenry/temporals/issues/34)).

## Count and exclusions

`count` is the number of occurrences you get back, after `exclude` is applied.
Dates from `include` count toward it too.

```ts
import "temporal-polyfill/global"; // only where there is no native Temporal
import { recur } from "@johnhenry/temporals";

const D = (s: string) => Temporal.PlainDate.from(s);

recur({ start: D("2026-01-01"), freq: "weekly", count: 4, exclude: [D("2026-01-08")] })
  .map(String).toArray(); // ["2026-01-01", "2026-01-15", "2026-01-22", "2026-01-29"]

recur({ start: D("2026-01-01"), freq: "weekly", count: 3, include: [D("2026-01-02")] })
  .map(String).toArray(); // ["2026-01-01", "2026-01-02", "2026-01-08"]
```

RFC 5545 differs: `COUNT` bounds the rule, and `EXDATE` is subtracted from those
results, so a calendar app shows three dates for the first example. To match
that, use `until` instead of `count` when you have exclusions.

## RRULE strings

```ts
import "temporal-polyfill/global"; // only where there is no native Temporal
import { recurFromString, ruleFromString, formatRule } from "@johnhenry/temporals";

const start = Temporal.PlainDate.from("2026-01-01");

recurFromString("FREQ=MONTHLY;BYDAY=2TU;COUNT=3", start).map(String).toArray();
// ["2026-01-13", "2026-02-10", "2026-03-10"]

const rule = ruleFromString("FREQ=WEEKLY;BYDAY=MO;COUNT=2", start); // a rule object
formatRule(rule); // "FREQ=WEEKLY;COUNT=2;BYDAY=MO"
```

<details open>
<summary>Animation: two rules, the days BYDAY allows, and the days the rule returns</summary>

<picture>
<source media="(prefers-reduced-motion: reduce)" srcset="/temporals/rrule-still.png" width="800" height="900" />
<img src="/temporals/rrule.gif" width="800" height="450" loading="lazy" alt="FREQ=MONTHLY;BYDAY=2TU;COUNT=3 from 1 January 2026: of all Tuesdays, the second one in each month is picked, 13 January, 10 February and 10 March. FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1;COUNT=3: of all weekdays, the last one in each month is picked, 30 January, 27 February and 31 March." />
</picture>

</details>

`recur.fromString` is the same function as `recurFromString`, but the 0.3.0
type declarations don't include it, so use `recurFromString` in TypeScript. Use
`ruleFromString` when you want to add `include`, `exclude`, or a DST policy
before running the rule.

`formatRule` writes the recurrence parts only. `start`, `include`, `exclude`,
and the DST options are not in the string; [`toICS`](/temporals/formatting/)
carries the start and the dates.

## This and following: `splitSeries`

`splitSeries(rule, at)` cuts a series at one of its occurrences. `before` covers
the occurrences earlier than `at`; `after` covers `at` onward. It divides
`count` and splits `include` and `exclude` across the cut. If `at` is not an
occurrence, it throws a `RangeError`.

```ts
import "temporal-polyfill/global"; // only where there is no native Temporal
import { recur, splitSeries } from "@johnhenry/temporals";

const { before, after } = splitSeries(
  { start: Temporal.PlainDate.from("2026-01-06"), freq: "weekly", count: 5 },
  Temporal.PlainDate.from("2026-01-20"),
);

recur(before).map(String).toArray(); // ["2026-01-06", "2026-01-13"]
recur(after).map(String).toArray();  // ["2026-01-20", "2026-01-27", "2026-02-03"]
```

Change `after` to edit this occurrence and the ones that follow.

## Fluent builder

`recurBuilder(start, freq?)` builds the same rule object with methods.

```ts
import "temporal-polyfill/global"; // only where there is no native Temporal
import { recurBuilder } from "@johnhenry/temporals";

recurBuilder(Temporal.PlainDate.from("2026-01-01"))
  .monthly().on({ weekday: "FR", nth: -1 }).count(3)
  .toArray().map(String); // ["2026-01-30", "2026-02-27", "2026-03-27"]

recurBuilder(Temporal.PlainDate.from("2026-01-05"))
  .weekly().every(2).on("MO", "WE")
  .toString(); // "FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE"
```

| Method | Sets |
| --- | --- |
| `daily()`, `weekly()`, `monthly()`, `yearly()` | `freq` |
| `every(n)` | `interval` |
| `on(...weekdays)` | `byWeekday` |
| `onDay(...days)` | `byMonthDay` |
| `inMonth(...months)` | `byMonth` |
| `setPos(...positions)` | `bySetPos` |
| `weekStartOn(day)` | `weekStart` |
| `count(n)`, `until(point)` | `count`, `until` |

`.rule` is the object built so far, `.points()` the lazy sequence, `.toArray()`
the materialised list, and `.toString()` the RRULE string. The builder has no
method for `include` or `exclude`; add them to `.rule` and pass it to `recur`.
