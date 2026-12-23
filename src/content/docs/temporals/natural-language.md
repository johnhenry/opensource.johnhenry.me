---
title: "Natural language: temporals-nl"
description: "@johnhenry/temporals-nl: parse phrases such as \"next friday 3pm\" into Temporal values with parseNatural."
sidebar:
  order: 8
---

`@johnhenry/temporals-nl` is a separate package that turns short English phrases
into Temporal values. It has one function, `parseNatural`. It reads dates and
times, not recurrences: "every tuesday" returns `null`.

```sh
npm install @johnhenry/temporals-nl
```

It needs Node 26 or later, or a global `Temporal`
(`import "temporal-polyfill/global"`; the polyfill is installed with it). The
package has no TypeScript declarations.

Version 0.2.0 depends on `@johnhenry/temporals` `^0.1.0 || ^0.2.0`, so if your
project uses temporals 0.3.0, npm installs a second, older copy for this
package.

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

A date phrase gives a `PlainDate`. A phrase with a time of day, a time unit, or
`now` gives a `ZonedDateTime`.

## Phrases

Case and extra spaces don't matter.

| Phrase | Examples |
| --- | --- |
| Named day | `today`, `tomorrow`, `yesterday`, `now` |
| Weekday | `friday`, `this friday`, `next monday`, `last friday` |
| Period | `next week`, `last month`, `this year` (the first day of it) |
| Offset | `in 3 days`, `in a week`, `in 2 hours`, `2 weeks ago` |
| Time of day (the next one) | `9am`, `9:30pm`, `17:45`, `noon`, `midnight`, `at 9` |
| Day and time | `tomorrow 9am`, `9am tomorrow`, `at 5pm on friday`, `in 2 days at 9am` |

## Options

| Option | Meaning |
| --- | --- |
| `now` | Reference time: a `ZonedDateTime`, `Instant`, `Date`, or epoch milliseconds. Default: the current time |
| `zone` | IANA zone the wall clock refers to. Default: the zone of `now`, else the system zone. An unknown zone throws `RangeError` |
| `timeZone` | Older name, used only when `zone` is absent and `now` has no zone |
| `weekStart` | First day of the week for `week` phrases: `"MO"` to `"SU"`, or 0 to 7. Default `"MO"` |

Source: [github.com/johnhenry/temporals-nl](https://github.com/johnhenry/temporals-nl).
