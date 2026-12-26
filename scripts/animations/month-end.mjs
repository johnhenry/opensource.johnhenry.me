// public/temporals/month-end.gif: anchor-relative steps against steps from the last result, and 29 February each year.
import { ACCENT, DIM, FAINT, INK, OFF, ON, animate, box, monthDay, text } from './lib.mjs';
import { monthly, yearly } from './month-end-data.mjs';

const X = (i) => -4.9 + i * 2.45;
const card = (label, i, y, color) => [box(X(i), y, 2.1, 0.8, FAINT), text(label, X(i), y, color, 0.4)];

async function months(p) {
  await p.show([text('One month at a time from 31 January', 0, 3.3, INK, 0.46)]);
  await p.show([text('range({ start, step: { months: 1 } }): each step counts from the start', 0, 2.3, DIM, 0.28)]);
  for (const [i, d] of monthly.range.entries()) {
    await p.show([...card(monthDay(d), i, 1.4, d.day === d.daysInMonth ? ON : OFF), text(i ? `start + ${i} mo` : 'start', X(i), 0.72, DIM, 0.24)], 0.3);
    await p.scene.wait(0.3);
  }
  await p.show([text('d = d.add({ months: 1 }): each step counts from the last result', 0, -0.5, DIM, 0.28)]);
  for (const [i, d] of monthly.chained.entries()) {
    const drifted = !d.equals(monthly.range[i]);
    await p.show([...card(monthDay(d), i, -1.4, drifted ? OFF : ON), text(i ? 'last + 1 mo' : 'start', X(i), -2.08, DIM, 0.24)], 0.3);
    await p.scene.wait(0.3);
  }
  await p.show([text('the 28th sticks after February', 0, -2.95, OFF, 0.34)]);
  await p.end();
}

async function years(p) {
  await p.show([text('Every year from 29 February 2024', 0, 3.3, INK, 0.46)]);
  await p.show(yearly.range.map((d, i) => text(String(d.year), X(i), 2.5, ACCENT, 0.34)));
  await p.show([text('range({ start, step: { years: 1 } }) uses the last day of February', 0, 1.8, DIM, 0.3)]);
  for (const [i, d] of yearly.range.entries()) await p.show(card(monthDay(d), i, 0.95, d.day === 29 ? ON : ACCENT), 0.4);
  await p.scene.wait(0.6);
  await p.show([text('recur({ start, freq: "yearly" }) runs in leap years only', 0, -0.6, DIM, 0.3)]);
  for (const [i, { year }] of yearly.range.entries()) {
    const run = yearly.recur.find((d) => d.year === year);
    await p.show(run ? card(monthDay(run), i, -1.45, ON) : [text('none', X(i), -1.45, OFF, 0.34)], 0.4);
  }
  await p.end();
}

await animate('month-end', [months, years]);
