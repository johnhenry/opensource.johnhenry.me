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

</details>

The deliberate limit: **`meetingSlots` finds availability, not the optimal
time.** Scoring by preference, fairness, or fragmentation is a solver concern
the library hands to you — with the inputs pre-computed.

For the worked version, see
[`examples/availability.mjs`](https://github.com/johnhenry/temporals/blob/main/examples/availability.mjs)
(working hours − meetings = open slots) and
[`examples/business.mjs`](https://github.com/johnhenry/temporals/blob/main/examples/business.mjs).
