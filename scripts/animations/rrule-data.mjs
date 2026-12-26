// The data behind the RRULE animation. Every date comes from recurFromString().
//   node scripts/animations/rrule-data.mjs
import "temporal-polyfill/global";
import { range, recurFromString } from "@johnhenry/temporals";

const start = Temporal.PlainDate.from("2026-01-01");

/** `candidates` are the days that `BYDAY` alone allows; `result` is what the whole rule returns. */
function expand(rule, byDay, picks) {
  const result = recurFromString(rule, start).toArray();
  const months = range({ start, step: { months: 1 }, count: result.length }).toArray();
  const end = months.at(-1).add({ months: 1 });
  const candidates = recurFromString(byDay, start).takeWhile((d) => Temporal.PlainDate.compare(d, end) < 0).toArray();
  return { rule, byDay, picks, months, candidates, result };
}

export const secondTuesday = expand("FREQ=MONTHLY;BYDAY=2TU;COUNT=3", "FREQ=MONTHLY;BYDAY=TU", "the 2nd one in each month");
export const lastWeekday = expand(
  "FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1;COUNT=3", "FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR", "BYSETPOS=-1: the last one in each month",
);

if (import.meta.main) console.log(JSON.stringify({ secondTuesday, lastWeekday }, null, 2));
