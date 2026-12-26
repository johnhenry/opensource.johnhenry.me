// public/temporals/meeting-slots.gif: two working days on one time line, and the windows in which both people are free.
import { Line } from '@johnhenry/ecmanim/node';
import { COOL, DIM, FAINT, INK, OFF, ON, animate, box, hhmm, monthDay, text } from './lib.mjs';
import { after, before } from './meeting-slots-data.mjs';

const L = -4, R = 6.6, ROWS = [1.55, -0.15];
const ms = (t) => t.epochMilliseconds;

const part = (data) => async (p) => {
  const works = data.people.map((q) => q.work.intervals[0]);
  // From an hour before the first start to an hour after the last end, for both days alike.
  const from = Math.min(...works.map((w) => ms(w.start))), to = from + 13.2 * 3_600_000;
  const x = (t) => L + ((R - L) * (ms(t) - from)) / (to - from);
  const bar = (i, y, color, h = 0.7, o = 1) => box((x(i.start) + x(i.end)) / 2, y, x(i.end) - x(i.start), h, color, o);
  await p.show([
    text(`${data.date.toLocaleString('en-US', { weekday: 'long' })}, ${monthDay(data.date)} ${data.date.year}`, 0, 3.4, INK, 0.46),
  ]);
  for (const [i, person] of data.people.entries()) {
    const y = ROWS[i], work = works[i];
    const marks = [];
    for (let t = work.start; Temporal.ZonedDateTime.compare(t, work.end) <= 0; t = t.add({ hours: 2 })) marks.push(text(hhmm(t), x(t), y + 0.62, DIM, 0.24));
    await p.show([text(person.name, -5.6, y + 0.15, INK, 0.34), text(`UTC${work.start.offset}`, -5.6, y - 0.25, DIM, 0.24), bar(work, y, COOL), ...marks], 0.5);
    await p.show(person.busy.intervals.flatMap((b) => [bar(b, y, OFF)]), 0.4);
  }
  await p.show([text('busy', 5.9, 2.75, OFF, 0.28), text('working', 4.5, 2.75, COOL, 0.28)], 0.3);
  await p.scene.wait(0.6);
  await p.show([text('meetingSlots({ participants, within, duration: { minutes: 30 } })', 0, -1.35, DIM, 0.28)]);
  for (const [i, slot] of data.slots.entries()) {
    const mid = (x(slot.start) + x(slot.end)) / 2;
    await p.show([
      new Line([x(slot.start), ROWS[0] + 0.4, 0], [x(slot.start), ROWS[1] - 0.5, 0], { strokeColor: ON, strokeWidth: 3 }),
      new Line([x(slot.end), ROWS[0] + 0.4, 0], [x(slot.end), ROWS[1] - 0.5, 0], { strokeColor: ON, strokeWidth: 3 }),
      box(mid, ROWS[1] - 0.6, x(slot.end) - x(slot.start), 0.16, ON),
      text(`${data.people.map((q, n) => `${q.name} ${hhmm(slot.localStarts[n])}`).join(', ')}, for ${slot.start.until(slot.end).total('minutes')} minutes`, 0, -2.05 - i * 0.55, ON, 0.32),
    ], 0.4);
    await p.scene.wait(0.8);
  }
  await p.end();
};

await animate('meeting-slots', [part(before), part(after)]);
