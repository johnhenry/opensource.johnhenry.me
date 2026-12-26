// public/temporals/rrule.gif: an RRULE, the days its BYDAY allows, and the days the whole rule returns.
import { ACCENT, DIM, FAINT, INK, ON, animate, box, monthDay, text } from './lib.mjs';
import { lastWeekday, secondTuesday } from './rrule-data.mjs';

const CELL = 0.56, ROW = 0.5;

const part = (data) => async (p) => {
  const lines = data.rule.length > 40 ? data.rule.split(/(?<=;)(?=BYSETPOS)/) : [data.rule];
  await p.show(lines.map((line, i) => text(line, 0, lines.length > 1 ? 3.55 - i * 0.5 : 3.3, INK, lines.length > 1 ? 0.36 : 0.46)));
  const at = new Map();
  const names = [], days = [];
  for (const [m, month] of data.months.entries()) {
    const left = (m - 1) * 4.5 - 3 * CELL;
    names.push(text(month.toLocaleString('en-US', { month: 'long', year: 'numeric' }), left + 3 * CELL, 2.45, INK, 0.32));
    for (const [i, day] of ['M', 'T', 'W', 'T', 'F', 'S', 'S'].entries()) names.push(text(day, left + i * CELL, 1.9, DIM, 0.24));
    for (let n = 1; n <= month.daysInMonth; n++) {
      const date = month.with({ day: n });
      const week = Math.floor((n - 1 + month.dayOfWeek - 1) / 7);
      const point = [left + (date.dayOfWeek - 1) * CELL, 1.4 - week * ROW];
      at.set(String(date), point);
      days.push(text(String(n), ...point, DIM, 0.26));
    }
  }
  await p.show([...names, ...days], 0.5);

  const caption = text(`${data.byDay.split(';')[1]}: ${data.candidates.length} days`, 0, -2.1, ACCENT, 0.34);
  await p.show([caption]);
  for (const month of data.months) {
    const inMonth = data.candidates.filter((d) => d.month === month.month);
    await p.show(inMonth.flatMap((d) => [box(...at.get(String(d)), CELL - 0.08, ROW - 0.06, FAINT), text(String(d.day), ...at.get(String(d)), ACCENT, 0.26)]), 0.4);
  }
  await p.scene.wait(1);
  await p.hide([caption]);
  await p.show([text(data.picks, 0, -2.1, ON, 0.34)]);
  for (const [i, d] of data.result.entries()) {
    await p.show([
      box(...at.get(String(d)), CELL - 0.08, ROW - 0.06, ON), text(String(d.day), ...at.get(String(d)), '#14161b', 0.28),
      text(monthDay(d), (i - 1) * 4.5, -2.95, ON, 0.42),
    ], 0.3);
    await p.scene.wait(0.5);
  }
  await p.end();
};

await animate('rrule', [part(secondTuesday), part(lastWeekday)]);
