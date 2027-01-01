// public/temporals/backoff.gif: the delays of backoff() on axes, capped at max, then with both kinds of jitter.
import { DashedLine, Dot, Line } from '@johnhenry/ecmanim/node';
import { ACCENT, COOL, DIM, FAINT, INK, OFF, animate, box, text } from './lib.mjs';
import { CLIENTS, jittered, max, plain } from './backoff-data.mjs';

const L = -5.2, R = 6.2, BOTTOM = -2.3, TOP = 2.1;
const X = (i) => L + ((i + 0.5) * (R - L)) / plain.length;
const Y = (s) => BOTTOM + ((TOP - BOTTOM) * s) / max;
const WIDTH = 1.1;

const axes = () => [
  new Line([L, BOTTOM, 0], [R, BOTTOM, 0], { strokeColor: DIM, strokeWidth: 3 }),
  new Line([L, BOTTOM, 0], [L, TOP + 0.3, 0], { strokeColor: DIM, strokeWidth: 3 }),
  ...[0, 10, 20, 30].map((s) => text(`${s} s`, L - 0.55, Y(s), DIM, 0.26)),
  ...plain.map((_, i) => text(String(i + 1), X(i), BOTTOM - 0.35, DIM, 0.28)),
  text('attempt', (L + R) / 2, BOTTOM - 0.85, DIM, 0.28),
];
const bar = (i, from, to, color) => box(X(i), (Y(from) + Y(to)) / 2, WIDTH, Math.max(Y(to) - Y(from), 0.02), color);

async function none(p) {
  await p.show([text('backoff({ base: { seconds: 1 }, max: { seconds: 30 } })', 0, 3.3, INK, 0.34), ...axes()]);
  await p.show([new DashedLine([L, Y(max), 0], [R, Y(max), 0], { strokeColor: OFF, strokeWidth: 3, numDashes: 15 }), text('max', L + 0.5, Y(max) + 0.25, OFF, 0.28)]);
  for (const [i, s] of plain.entries()) {
    await p.show([bar(i, 0, s, ACCENT), text(`${s} s`, X(i), Y(s) + 0.25, INK, 0.3)], 0.3);
    await p.scene.wait(0.35);
  }
  await p.end(2.5);
}

const jitter = (kind, lowest, what) => async (p) => {
  await p.show([text(`jitter: "${kind}"`, 0, 3.4, INK, 0.44), text(`${what}, ${CLIENTS} clients`, 0, 2.75, DIM, 0.3), ...axes()]);
  await p.show(plain.map((s, i) => bar(i, s * lowest, s, FAINT)), 0.4);
  for (const i of plain.keys()) {
    await p.show(jittered[kind].map((delays, c) =>
      new Dot({ point: [X(i) + ((c + 0.5) / CLIENTS - 0.5) * (WIDTH - 0.1), Y(delays[i]), 0], radius: 0.07, fillColor: COOL, fillOpacity: 1 })), 0.2);
    await p.scene.wait(0.3);
  }
  await p.end(2.5);
};

await animate('backoff', [none, jitter('full', 0, 'anywhere from 0 to the delay'), jitter('equal', 0.5, 'from half the delay to the delay')]);
