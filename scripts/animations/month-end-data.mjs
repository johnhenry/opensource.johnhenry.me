// The data behind the month-end animation: range() steps from its start every time; adding a month to the last result does
// not. And a yearly 29 February with range() and with recur().
//   node scripts/animations/month-end-data.mjs
import "temporal-polyfill/global";
import { range, recur } from "@johnhenry/temporals";

const jan31 = Temporal.PlainDate.from("2026-01-31");
const months = range({ start: jan31, step: { months: 1 }, count: 5 }).toArray();
const chained = [jan31];
while (chained.length < months.length) chained.push(chained.at(-1).add({ months: 1 }));
export const monthly = { start: jan31, range: months, chained };

const feb29 = Temporal.PlainDate.from("2024-02-29");
export const yearly = {
  start: feb29,
  range: range({ start: feb29, step: { years: 1 }, count: 5 }).toArray(),
  recur: recur({ start: feb29, freq: "yearly", until: feb29.add({ years: 4 }) }).toArray(),
};

if (import.meta.main) console.log(JSON.stringify({ monthly, yearly }, null, 2));
