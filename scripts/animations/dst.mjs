// public/temporals/dst.gif: what the clock does on the two days with an offset change in New York, and when a daily job
// runs. Every time shown comes from dst-data.mjs, so from transitionsBetween() and recur(); none is typed here.
import { Dot, Line } from '@johnhenry/ecmanim/node';
import { ACCENT, DIM, INK, OFF, ON, animate, hhmm, monthDay, text } from './lib.mjs';
import { fallBack, springForward } from './dst-data.mjs';

const LEFT = -4.375, STEP = 1.75, AXIS_Y = 1.1;

/** What happened to the job on the day itself, for one policy. */
function outcome(data, runs) {
  const run = runs.find((r) => r.toPlainDate().equals(data.date));
  if (!run) return ['does not run', OFF];
  if (data.kind === 'gap') return [`runs at ${hhmm(run)}`, ON];
  return [`runs once, at ${hhmm(run)}${run.offset}`, ON];
}

const part = (data) => async (p, scene) => {
  const span = `${hhmm(data.wall.from)} to ${hhmm(data.wall.to)}`;
  const title = data.kind === 'gap' ? `${span} does not happen` : `${span} happens twice`;
  await p.show([
    text(`New York, ${monthDay(data.date)} ${data.date.year}`, 0, 3.35, DIM, 0.36),
    text(title, 0, 2.6, INK, 0.5),
  ]);

  // One tick per elapsed hour, with what the wall clock reads there.
  const x = (instant) => LEFT + STEP * (Number(instant.epochMilliseconds - data.hourly[0].epochMilliseconds) / 3_600_000);
  const last = data.hourly.at(-1);
  const axis = new Line([LEFT, AXIS_Y, 0], [x(last), AXIS_Y, 0], { strokeColor: DIM, strokeWidth: 3 });
  const dot = new Dot({ point: [LEFT, AXIS_Y, 0], radius: 0.13, fillColor: ACCENT, fillOpacity: 1 });
  await p.show([axis, dot, text('wall clock, one tick per hour that really passes', 0, -0.35, DIM, 0.28)]);
  for (const [i, hour] of data.hourly.entries()) {
    if (i) await scene.play(dot.animate({ runTime: 0.55, rateFunc: (t) => t }).moveTo([x(hour), AXIS_Y, 0]));
    const changed = hour.epochMilliseconds === data.transition.epochMilliseconds;
    const tick = new Line([x(hour), AXIS_Y - 0.14, 0], [x(hour), AXIS_Y + 0.14, 0], { strokeColor: changed ? ACCENT : DIM, strokeWidth: 3 });
    await p.show([tick, text(hhmm(hour), x(hour), 0.62, changed ? ACCENT : INK, 0.34), text(hour.offset, x(hour), 0.2, DIM, 0.24)], 0.2);
  }

  // The daily job, under each policy.
  const option = data.kind === 'gap' ? 'dstGap' : 'dstOverlap';
  await p.show([text(`A job every day at ${hhmm(data.at)}`, 0, -1.2, INK, 0.42)]);
  for (const [i, [policy, runs]] of Object.entries(data.daily).entries()) {
    const [what, color] = outcome(data, runs);
    await p.show([text(`${option}: "${policy}"`, -3.1, -1.95 - i * 0.65, DIM, 0.32), text(what, 2.8, -1.95 - i * 0.65, color, 0.32)]);
    await scene.wait(0.6);
  }
  await p.end();
};

await animate('dst', [part(springForward), part(fallBack)]);
