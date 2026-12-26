// public/temporals/intervals.gif: Allen's 13 relations between two half-open intervals, then free = work - busy.
import { Line } from '@johnhenry/ecmanim/node';
import { ACCENT, COOL, DIM, FAINT, INK, OFF, ON, animate, box, hhmm, monthDay, text } from './lib.mjs';
import { algebra, axis, b, relations } from './intervals-data.mjs';

const LEFT = -5.6, RIGHT = 5.6;

async function allen(p) {
  const x = (d) => LEFT + ((RIGHT - LEFT) * axis[0].until(d).days) / axis[0].until(axis.at(-1)).days;
  const bar = (i, y, color) => box((x(i.start) + x(i.end)) / 2, y, x(i.end) - x(i.start), 0.5, color);
  const ticks = axis.flatMap((d, i) => [
    new Line([x(d), 0.95, 0], [x(d), 2.45, 0], { strokeColor: FAINT, strokeWidth: 1 }), ...(i % 2 ? [] : [text(monthDay(d).split(' ')[1], x(d), 0.65, DIM, 0.24)]),
  ]);
  await p.show([text('a.relation(b)', 0, 3.3, INK, 0.46), text('January 2026', RIGHT - 0.5, 0.15, DIM, 0.24), ...ticks]);
  await p.show([bar(b, 1.35, COOL), text('b', x(b.start) - 0.25, 1.35, COOL, 0.34)]);
  // Every relation seen so far, small: a above b, on the same days.
  const small = (i, { a, relation }) => {
    const [cx, cy] = [-5.6 + (i % 5) * 2.8, -1.25 - Math.floor(i / 5) * 1.05];
    const at = (d) => cx + ((x(d) - (x(b.start) + x(b.end)) / 2) / (RIGHT - LEFT)) * 2.6;
    const mini = (v, y, color) => box((at(v.start) + at(v.end)) / 2, y, at(v.end) - at(v.start), 0.13, color);
    return [mini(a, cy + 0.17, ACCENT), mini(b, cy - 0.02, COOL), text(relation, cx, cy - 0.36, DIM, 0.28)];
  };
  let now = [];
  for (const [i, { a, relation }] of relations.entries()) {
    const next = [bar(a, 2.05, ACCENT), text('a', x(a.start) - 0.25, 2.05, ACCENT, 0.34), text(relation, 0, -0.2, ACCENT, 0.5)];
    if (now.length) await p.hide(now, 0.1);
    await p.show(next, 0.1);
    await p.show(small(i, { a, relation }), 0.1);
    await p.scene.wait(1.1);
    now = next;
  }
  await p.end(2);
}

async function free(p) {
  const { hours, work, busy, free } = algebra;
  const [from, to] = [hours[0], hours.at(-1)];
  const L = -4.2, R = 6.2;
  const x = (t) => L + ((R - L) * from.until(t).total('minutes')) / from.until(to).total('minutes');
  const row = (set, y, color) => set.intervals.map((i) => box((x(i.start) + x(i.end)) / 2, y, x(i.end) - x(i.start), 0.6, color));
  await p.show([
    text('work.difference(busy)', 0, 3.3, INK, 0.46),
    ...hours.flatMap((h) => [new Line([x(h), -1.4, 0], [x(h), 2.4, 0], { strokeColor: FAINT, strokeWidth: 1 }), text(hhmm(h), x(h), -1.7, DIM, 0.24)]),
  ]);
  for (const [name, set, y, color] of [['work', work, 1.9, COOL], ['busy', busy, 0.6, OFF], ['free', free, -0.7, ON]]) {
    await p.show([text(name, -5.6, y, color, 0.38), ...row(set, y, color)], 0.6);
    await p.scene.wait(0.8);
  }
  const spans = free.intervals.map((i) => `${hhmm(i.start)}-${hhmm(i.end)}`).join('   ');
  await p.show([text(spans, 0, -2.5, ON, 0.32), text(`free.totalDuration(): ${free.totalDuration()}`, 0, -3.2, DIM, 0.3)]);
  await p.end();
}

await animate('intervals', [allen, free]);
