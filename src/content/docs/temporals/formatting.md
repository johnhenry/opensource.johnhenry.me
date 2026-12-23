---
title: "Formatting: humanize & ics"
description: "Human-readable durations and relative time (@johnhenry/temporals/humanize), and iCalendar import/export (@johnhenry/temporals/ics)."
sidebar:
  order: 7
---

Two output-oriented subpaths: one talks to humans, one talks to calendars.

## `@johnhenry/temporals/humanize`

```ts
import {
  humanizeDuration, parseDuration, formatRelative, fromNow,
} from "@johnhenry/temporals/humanize";

humanizeDuration(Temporal.Duration.from({ hours: 2, minutes: 3 }));
// "2 hours, 3 minutes"
humanizeDuration(dur, { short: true });   // "2h 3m"
humanizeDuration(dur, { max: 1 });        // "2 hours" — largest units only
humanizeDuration(dur, { locale: "fr" });  // localized (see caveat below)

parseDuration("1h30m");   // Temporal.Duration — shorthand in, real duration out
formatRelative(from, to); // "in 5 days"  (Intl.RelativeTimeFormat)
fromNow(someDate);        // "3 days ago"
```

`parseDuration` and `fromNow` need a `Temporal` to build values with: a native
one, `temporal-polyfill/global`, or `configureTemporal` (see the
[overview](/temporals/#install)). The same applies to `fromICS` below.

`formatRelative` and `fromNow` take `locale` and `numeric`. With the default
`numeric: "auto"` one day ahead reads "tomorrow"; `"always"` gives "in 1 day".

### Sub-second precision

`humanizeDuration` renders down to seconds and ignores anything smaller. Set
`precision` to `"millisecond"`, `"microsecond"`, or `"nanosecond"` to keep it:

```ts
import "temporal-polyfill/global"; // only where there is no native Temporal
import { humanizeDuration } from "@johnhenry/temporals/humanize";

const d = Temporal.Duration.from({ seconds: 1, milliseconds: 500 });
humanizeDuration(d);                             // "1 second"
humanizeDuration(d, { precision: "millisecond" }); // "1 second, 500 milliseconds"
```

### What `parseDuration` accepts

Whole numbers with the units `y`, `mo`, `w`, `d`, `h`, `m` (minutes), `s`, and
`ms`. It is not a validator: text it doesn't recognise is skipped, so `"1h30"`
parses as one hour. Check the input yourself if that matters.

### `humanizeDuration` reads units as-is — it does not balance

A `Duration` of `{ minutes: 90 }` renders as **"90 minutes"**, not "1 hour,
30 minutes". Balancing is a rounding decision with a calendar-dependent answer
(how long is a month?), so the library leaves it to you: `.round()` the
duration first if you want it rebalanced.

### Localization is opt-in and runtime-gated

Passing `locale` uses `Intl.DurationFormat` **when the runtime has it**
(Node 24+, modern browsers) and silently falls back to the built-in English
rendering otherwise. Same-version output can differ across runtimes — don't
snapshot-test localized strings across Node versions.

In 0.3.0, passing `locale` with a zero or sub-second duration throws a
`TypeError` on runtimes that have `Intl.DurationFormat`. Omit `locale` for that
case.

`formatRelative`/`fromNow` pick the largest sensible unit via
`Intl.RelativeTimeFormat`; zero-difference inputs render as "now"-equivalents
rather than "in 0 seconds".

## `@johnhenry/temporals/ics`

Minimal RFC 5545 import/export for recurring events — `DTSTART`, `RRULE`,
`EXDATE`, `RDATE` — bridging `recur` rules to the format calendars actually
speak.

```ts
import { toICS, fromICS, icsToSeq } from "@johnhenry/temporals/ics";

const ics = toICS([{ start, rrule: "FREQ=WEEKLY;COUNT=4", exdate: [skipDay] }]);

const [event] = fromICS(ics); // Temporal values + the RRULE string
icsToSeq(event).toArray();    // expand DTSTART + RRULE + EXDATE/RDATE → Seq
```

### How Temporal types map to the wire

Four Temporal point types round-trip through `DTSTART`/`DTEND`/`EXDATE`/`RDATE`,
each with its own wire form — most surprises live in this table:

| Temporal value | On the wire | Meaning |
| --- | --- | --- |
| `PlainDate` | `DTSTART;VALUE=DATE:20260101` | All-day event |
| `ZonedDateTime` | `DTSTART;TZID=America/New_York:20260101T090000` | Wall-clock time in a named zone |
| `Instant` | `DTSTART:20260101T140000Z` | Absolute UTC moment |
| `PlainDateTime` | `DTSTART:20260101T090000` | "Floating" time — no zone at all |

Parsing runs the same table in reverse: `VALUE=DATE` → `PlainDate`, a `TZID`
param → `ZonedDateTime`, a trailing `Z` → `Instant`, and a bare datetime →
`PlainDateTime`. Which type you feed `toICS` is therefore a semantic choice,
not a formatting one — a floating `PlainDateTime` and an `Instant` render one
character apart but mean different things to every calendar that imports them.

### Round-trips are tested, zones included

`toICS(fromICS(x))` is exercised in the suite for all-day events *and* zoned
events — a `ZonedDateTime` start emits `DTSTART;TZID=…` and comes back as a
`ZonedDateTime` in the same zone. All-day `PlainDate` starts use `VALUE=DATE`.

### Expansion obeys the same rules as `recur`

`icsToSeq` runs the same recurrence engine as the core, so everything on the
[index page](/temporals/) holds: EXDATE removes occurrences *before* `COUNT`
is applied to what remains, RDATE merges sorted and deduplicated, and DST
policy applies to zoned starts.

This is not what RFC 5545 says, and calendar apps follow the RFC. For
`DTSTART` 2026-01-01, `RRULE:FREQ=WEEKLY;COUNT=4`, and `EXDATE` 2026-01-08,
`icsToSeq` returns four dates (01-01, 01-15, 01-22, 01-29). A calendar app
shows three (01-01, 01-15, 01-22).

### Scope

This is an event-recurrence codec, not a full iCalendar suite — no VTODO,
VALARM, VTIMEZONE generation, or free/busy publishing. It covers the subset
where Temporal values and RRULEs need to enter or leave `.ics` files; zone
names ride on `TZID` and resolve through Temporal's own IANA handling.

Limits of 0.3.0 to check before you import or publish a real calendar:

- A `VALARM` block inside an event is not skipped. Its `UID` and `SUMMARY`
  replace the event's. Remove alarm blocks before calling `fromICS`.
- When an event has several `EXDATE` (or `RDATE`) lines, only the last one is
  kept. Many calendar apps write one line per excluded date.
- `toICS` writes `UID` only when you give one, and never writes `DTSTAMP`. RFC
  5545 requires both, so some importers may refuse the file.

Worked examples:
[`examples/humanize.mjs`](https://github.com/johnhenry/temporals/blob/main/examples/humanize.mjs) ·
[`examples/ics.mjs`](https://github.com/johnhenry/temporals/blob/main/examples/ics.mjs).
