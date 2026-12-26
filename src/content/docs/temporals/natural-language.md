---
title: "Natural language: temporals-nl"
description: "@johnhenry/temporals-nl: parse phrases such as \"next friday 3pm\" into Temporal values with parseNatural."
sidebar:
  order: 8
---

`@johnhenry/temporals-nl` is a separate package that turns short English phrases
into Temporal values with one function, `parseNatural`. It reads dates, times,
and ranges, not recurrences: "every tuesday" returns `null`.

```sh
npm install @johnhenry/temporals-nl
```

It needs Node 26 or later, or a global `Temporal`
(`import "temporal-polyfill/global"`; the polyfill is installed with it). The
package has no TypeScript declarations.

It depends on `@johnhenry/temporals` `^0.2.0 || ^0.3.0 || ^0.4.0`.

```js
import "temporal-polyfill/global"; // only where there is no native Temporal
import { parseNatural } from "@johnhenry/temporals-nl";

const now = Temporal.ZonedDateTime.from("2026-12-23T10:00[UTC]"); // a Wednesday

String(parseNatural("next monday", { now }));     // "2026-12-28"
String(parseNatural("next friday 3pm", { now })); // "2026-12-25T15:00:00+00:00[UTC]"
String(parseNatural("in 2 hours", { now }));      // "2026-12-23T12:00:00+00:00[UTC]"
String(parseNatural("2 weeks ago", { now }));     // "2026-12-09"
String(parseNatural("9am", { now }));             // "2026-12-24T09:00:00+00:00[UTC]"
parseNatural("gibberish", { now });               // null
```

A date phrase gives a `PlainDate`. A phrase with a time of day, a unit smaller
than a day, or `now` gives a `ZonedDateTime`. A range gives an `Interval` of
`PlainDate`s. `parseNatural` returns `null` for a phrase it does not know, and
for an answer that Temporal cannot hold.

## Phrases

Case and extra spaces don't matter.

| Phrase | Examples |
| --- | --- |
| Named day | `today`, `tomorrow`, `yesterday`, `the day after tomorrow`, `now` |
| Weekday | `friday`, `this friday`, `next monday`, `last friday` |
| Period | `next week`, `last month`, `this year` (the first day of it) |
| Offset | `in 3 days`, `in 1h30m`, `3 hours from now`, `an hour and a half ago` |
| Date | `2026-12-25`, `oct 20`, `3rd of March 2027` (without a year, the next one) |
| Date and time | `2026-12-25 18:30`, `2026-12-25T18:30:00+02:00`, `oct 20 at 9am` |
| Time of day (the next one) | `9am`, `9:30pm`, `17:45`, `noon`, `midnight`, `at 9` |
| Day and time | `tomorrow 9am`, `9am tomorrow`, `at 5pm on friday`, `in 2 days at 9am` |
| Day in a period | `first monday of next month`, `last day of month`, `end of week`, `beginning of next year` |
| Counted from a day | `2 weeks from tuesday`, `3 days after oct 20` |
| Business days | `in 3 business days`, `next business day` |
| Range | `this weekend`, `next 3 days`, `last 2 weeks` |

A range is half-open, like every `Interval`: `end` is the day after the last one.
If your code expects a single point, check for `value instanceof Interval`.

```js
import "temporal-polyfill/global"; // only where there is no native Temporal
import { parseNatural } from "@johnhenry/temporals-nl";
import { BusinessCalendar, usFederalHolidays } from "@johnhenry/temporals/business";

const now = Temporal.ZonedDateTime.from("2026-12-23T10:00[UTC]");
const calendar = new BusinessCalendar({ holidays: usFederalHolidays() });

String(parseNatural("this weekend", { now }));                  // "2026-12-26/2026-12-28"
String(parseNatural("in 3 business days", { now }));            // "2026-12-28"
String(parseNatural("in 3 business days", { now, calendar }));  // "2026-12-29", Christmas is a holiday
String(parseNatural("in 2 days", { now, keepTime: true }));     // "2026-12-25T10:00:00+00:00[UTC]"
```

## Options

| Option | Meaning |
| --- | --- |
| `now` | Reference time: a `ZonedDateTime`, `Instant`, `Date`, or epoch milliseconds. Default: the current time |
| `zone` | IANA zone the wall clock refers to. Default: the zone of `now`, else the system zone. An unknown zone throws `RangeError` |
| `timeZone` | Older name, used only when `zone` is absent and `now` has no zone |
| `weekStart` | First day of the week for `week` phrases: `"MO"` to `"SU"`, or 0 to 7. Default `"MO"` |
| `keepTime` | `true` keeps the clock of `now` for offsets of whole days and larger, and returns a `ZonedDateTime`. Default `false` |
| `calendar` | The `BusinessCalendar` that business days count by. Default: Monday to Friday, no holidays |
| `locale` | The language of the phrase. Default: English |
| `backend` | A second parser for phrases that give `null` |

## Spanish, or your own language

```js
import "temporal-polyfill/global"; // only where there is no native Temporal
import { parseNatural } from "@johnhenry/temporals-nl";
import es from "@johnhenry/temporals-nl/locale/es";

const now = Temporal.ZonedDateTime.from("2026-12-23T10:00[UTC]");
String(parseNatural("el próximo viernes a las 9", { now, locale: es }));
// "2026-12-25T09:00:00+00:00[UTC]"
```

A locale is a plain object and replaces English for that call. Use
[`locale/es.mjs`](https://github.com/johnhenry/temporals-nl/blob/main/locale/es.mjs)
as a model for another language.

## More phrases with chrono-node

[chrono-node](https://github.com/wanasit/chrono) is an optional peer dependency.
As a backend it reads only the phrases that the built-in parser does not know:

```sh
npm install chrono-node
```

```js
import "temporal-polyfill/global"; // only where there is no native Temporal
import * as chrono from "chrono-node";
import { parseNatural } from "@johnhenry/temporals-nl";
import { chronoBackend } from "@johnhenry/temporals-nl/backend/chrono";

const now = Temporal.ZonedDateTime.from("2026-12-23T10:00[UTC]");
const backend = chronoBackend(chrono);

parseNatural("tonight at 8", { now });                    // null
String(parseNatural("tonight at 8", { now, backend }));   // "2026-12-23T20:00:00+00:00[UTC]"
String(parseNatural("10 - 12 August", { now, backend })); // "2027-08-10/2027-08-13"
```

Source: [github.com/johnhenry/temporals-nl](https://github.com/johnhenry/temporals-nl).
