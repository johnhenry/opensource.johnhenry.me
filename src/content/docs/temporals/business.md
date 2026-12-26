---
title: "Business time"
description: "Business days, holiday rules, working hours, and availability on @johnhenry/temporals — free = work − busy, with multi-zone meeting slots."
sidebar:
  order: 6
---

Two layers cooperate here. The **core entry** provides the interval algebra —
`Interval`, `IntervalSet`, `conflicts` — and `@johnhenry/temporals/business`
provides the working-time vocabulary on top: calendars, holidays, hours,
durations, and mutual availability.

## free = work − busy

That's a test name (*"free = work − busy (availability)"*), and it's the whole
availability model. `IntervalSet` is a normalized (merged, sorted) set of
intervals with `union` / `intersection` / `difference` / `gaps`:

```ts
import { Interval, IntervalSet, conflicts } from "@johnhenry/temporals";

const free = work.difference(busy); // an IntervalSet of open slots
free.totalDuration();               // summed coverage
free.gaps();                        // the complement, interior or within a bound

conflicts(bookings); // [ [a, b], … ] — every overlapping pair
```

Three behaviors to internalize:

- **Half-open everywhere.** A meeting ending at 10:00 and one starting at
  10:00 do **not** conflict — abutting is not overlapping (and
  `IntervalSet.from` *merges* abutting intervals into one).
- **`conflicts` detects; policy is yours.** It returns the overlapping pairs;
  what to cancel or shift is not the library's call.
- **Allen's 13 relations** are on `Interval` (`a.relation(b)` → `meets`,
  `overlaps`, `during`, …) when a boolean `overlaps()` isn't precise enough.

## Business calendars and holidays

```ts
import {
  BusinessCalendar, Holidays, usFederalHolidays,
  ukBankHolidays, canadaFederalHolidays,
  fixedHoliday, nthWeekdayHoliday, easterHoliday,
} from "@johnhenry/temporals/business";

const cal = new BusinessCalendar({ holidays: usFederalHolidays() });
cal.isBusinessDay(date);
cal.addBusinessDays(date, 5);
cal.nthBusinessDay(2026, 1, -1); // last business day of January — payroll
```

Holiday rules are functions `(year) => PlainDate | null`, built from three
combinators that reuse the RRULE nth-weekday logic — Thanksgiving *is*
`nthWeekdayHoliday(11, "TH", 4)`, and `easterHoliday(-2)` is Good Friday
(computus included). `observed` supports `"us"` and `"uk"` weekend-shift
styles, so July 4th on a Saturday lands where HR says it does.

Three sets are ready to use:

| Set | Days |
| --- | --- |
| `usFederalHolidays()` | The 11 US federal holidays |
| `ukBankHolidays(region?)` | Bank holidays of `"england-wales"` (default), `"scotland"`, or `"northern-ireland"`, with substitute days |
| `canadaFederalHolidays()` | The 10 general holidays of the Canada Labour Code. One on a weekend moves to the next working day |

They follow rules, and the rules of today apply to every year. One-off days, such
as Scotland's bank holiday on 15 June 2026, are not included, and neither are
provincial holidays in Canada.

A `Holidays` value is a set of rules. Build your own with `Holidays.of`, and
set the weekend if it isn't Saturday and Sunday:

```ts
import "temporal-polyfill/global"; // only where there is no native Temporal
import {
  BusinessCalendar, Holidays,
  fixedHoliday, nthWeekdayHoliday, easterHoliday,
} from "@johnhenry/temporals/business";

const holidays = Holidays.of(
  fixedHoliday(12, 25, { observed: "us" }),
  easterHoliday(-2),
  nthWeekdayHoliday(11, "TH", 4),
);
holidays.has(Temporal.PlainDate.from("2026-12-25")); // true
holidays.inYear(2026).map(String); // ["2026-04-03", "2026-11-26", "2026-12-25"]

const cal = new BusinessCalendar({ holidays });
cal.nextBusinessDay(Temporal.PlainDate.from("2026-12-24"));     // 2026-12-28
cal.previousBusinessDay(Temporal.PlainDate.from("2026-12-28")); // 2026-12-24
cal.businessDays({                                              // lazy, [start, end)
  start: Temporal.PlainDate.from("2026-12-23"),
  end: Temporal.PlainDate.from("2026-12-30"),
}).map(String).toArray(); // ["2026-12-23", "2026-12-24", "2026-12-28", "2026-12-29"]

const gulf = new BusinessCalendar({ weekend: ["FR", "SA"] });
gulf.isBusinessDay(Temporal.PlainDate.from("2026-01-04")); // true, a Sunday
```

`businessDays` without `end` is unbounded. `nthBusinessDay` returns `null` when
the month has fewer business days than you asked for.

## Working hours — overnight windows are first-class

```ts
import { WorkingHours, businessDuration } from "@johnhenry/temporals/business";

const hours = new WorkingHours({
  windows: [["22:00", "06:00"]],  // cross-midnight shift: valid, tested
  calendar: cal,
});
hours.isOpen(zdt);
hours.nextOpen(zdt);

businessDuration(start, end, hours); // elapsed *working* time only
```

`businessDuration` counts only time inside the windows on business days —
weekends, holidays, and off-hours contribute zero.
`hours.intervalsBetween(start, end)` returns those windows, clipped to
`[start, end)`, as an `IntervalSet`.

`nextOpen` returns the instant you passed if it is already open, and
`undefined` if nothing opens within a year.

### Window edges on DST days

A window's open or close time can fall on a time that a DST change skips or
repeats. The `dst` option picks the reading:

| `dst` | Skipped time | Repeated time |
| --- | --- | --- |
| `"compatible"` (default) | moves forward | first occurrence |
| `"earlier"` | moves back | first occurrence |
| `"later"` | moves forward | second occurrence |
| `"reject"` | throws `RangeError` | throws `RangeError` |

```ts
import "temporal-polyfill/global"; // only where there is no native Temporal
import { WorkingHours } from "@johnhenry/temporals/business";

const night = new WorkingHours({ windows: [["02:30", "04:00"]], dst: "earlier" });

night.intervalsBetween(
  Temporal.ZonedDateTime.from("2026-03-08T00:00[America/New_York]"),
  Temporal.ZonedDateTime.from("2026-03-09T00:00[America/New_York]"),
).toString();
// from 01:30-05:00 to 04:00-04:00 (the default starts at 03:30-04:00)
```

The type of the option is exported as `DstPolicy`.

## `meetingSlots` — mutual availability across time zones

The capstone: windows in which **every** participant is working and free,
each evaluated in their own zone, compared by instant.

```ts
import { meetingSlots } from "@johnhenry/temporals/business";

const slots = meetingSlots({
  participants: [
    { hours, timeZone: "America/New_York", busy: nyBusy },
    { hours, timeZone: "America/Los_Angeles" },
  ],
  within,                       // Interval<ZonedDateTime>
  duration: { minutes: 30 },
});
```

Each slot is a free window at least `duration` long, not a meeting of exactly
that length. It has `interval`, `start`, and `end` (`start` and `end` repeat the
interval's bounds, in the zone of `within`). Pass `limit` to cap the number of
slots returned; they come earliest first.

Each slot is **enriched** so ranking is a one-liner: `localStarts` (each
participant's wall-clock start), `earliestLocalHour`, `latestLocalHour`.

```ts
slots.sort((a, b) => a.latestLocalHour - b.latestLocalHour); // "not too late for anyone"
```

<details open>
<summary>Animation: the same two people before and after a clock change</summary>

<picture>
<source media="(prefers-reduced-motion: reduce)" srcset="/temporals/meeting-slots-still.png" width="800" height="900" />
<img src="/temporals/meeting-slots.gif" width="800" height="450" loading="lazy" alt="New York and London both work from 09:00 to 17:00. New York is busy at 10:00, London at 15:00, each for half an hour. On Friday 6 March 2026 the two meetings are at the same moment, and both are free from 09:00 in New York, 14:00 in London, for 60 minutes and from 10:30, 15:30 in London, for 90 minutes. On Monday 9 March New York is on daylight saving time and London is not: both are free from 09:00, 13:00 in London, for 60 minutes, from 10:30, 14:30 in London, for 30 minutes and from 11:30, 15:30 in London, for 90 minutes." />
</picture>

[Try other hours and time zones](/temporals/concepts/#a-meeting-in-two-time-zones).

</details>

### Ranked meeting times

By default you get whole free windows. Two options turn them into ranked
candidates:

- `step` cuts each window into meetings of exactly `duration`, one starting every
  `step`. Each slot then has a `window`, the free window it was cut from.
- `scorers` orders the slots by the weighted sum of scores, highest first. `limit`
  then keeps the best ones.

```ts
import "temporal-polyfill/global"; // only where there is no native Temporal
import { Interval } from "@johnhenry/temporals";
import {
  WorkingHours, meetingSlots, timezoneFairness, preferMornings,
} from "@johnhenry/temporals/business";

const nineToFive = new WorkingHours({ windows: [["09:00", "17:00"]] });

const best = meetingSlots({
  participants: [
    { hours: nineToFive, timeZone: "America/New_York" },
    { hours: nineToFive, timeZone: "Europe/London" },
  ],
  within: new Interval(
    Temporal.ZonedDateTime.from("2026-01-05T00:00[America/New_York]"),
    Temporal.ZonedDateTime.from("2026-01-06T00:00[America/New_York]"),
  ),
  duration: { minutes: 30 },
  step: { minutes: 30 },
  scorers: [{ score: timezoneFairness, weight: 2 }, { score: preferMornings }],
  limit: 3,
});
best.map((s) => s.localStarts.join(" / "));
// ["09:30:00 / 14:30:00", "09:00:00 / 14:00:00", "10:00:00 / 15:00:00"]
```

| Score | Prefers |
| --- | --- |
| `preferMornings` | Early starts, averaged over the participants |
| `timezoneFairness` | Slots where the person furthest from midday is closest to it |
| `minimizeFragmentation` | Slots at an end of their free window. Needs `step` |

A score is a function from a slot to a number, so you can add your own. Each
candidate is scored by itself: `meetingSlots` does not place several meetings at
once.

For the worked version, see
[`examples/availability.mjs`](https://github.com/johnhenry/temporals/blob/main/examples/availability.mjs)
(working hours − meetings = open slots) and
[`examples/business.mjs`](https://github.com/johnhenry/temporals/blob/main/examples/business.mjs).
