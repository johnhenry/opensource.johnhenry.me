#!/usr/bin/env node
// Renders public/temporals/dst.gif: what the clock does on the two days with an offset change in New York, and when a
// daily job runs. Every time shown comes from dst-data.mjs, so from transitionsBetween() and recur(); none is typed here.
//
//   npm run animations
//
// Needs ffmpeg on the PATH. ecmanim's own GIF encoder writes every frame in full (6 MB here), and its ffmpeg one dithers
// the plain background; so ffmpeg writes the frames of the first one again, without dither and with only what changes.
// The site build does not run this, so the GIF is committed; keep it under 1 MB.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Dot, FadeIn, FadeOut, Line, Scene, Text, render } from '@johnhenry/ecmanim/node';
import { fallBack, springForward } from './dst-data.mjs';

const OUT = path.resolve(import.meta.dirname, '../../public/temporals/dst.gif');
const INK = '#e8e6e3', DIM = '#8d929c', ACCENT = '#ffb454', OFF = '#ff6b6b', ON = '#7fd88f';
const LEFT = -4.375, STEP = 1.75, AXIS_Y = 1.1;

const hhmm = (t) => t.toString({ smallestUnit: 'minute' }).slice(0, 5);
const clock = (zdt) => hhmm(zdt.toPlainTime());
const day = (d) => d.toLocaleString('en-US', { day: 'numeric', month: 'short' });
const text = (string, x, y, color = INK, fontSize = 0.36) => new Text(string, { point: [x, y, 0], fontSize, fillColor: color });

/** What happened to the job on the day itself, for one policy. */
function outcome(data, runs) {
  const run = runs.find((r) => r.toPlainDate().equals(data.date));
  if (!run) return ['does not run', OFF];
  if (data.kind === 'gap') return [`runs at ${clock(run)}`, ON];
  return [`runs once, at ${clock(run)}${run.offset}`, ON];
}

async function part(scene, data) {
  const shown = [];
  const show = async (mobjects, time = 0.4) => {
    shown.push(...mobjects);
    await scene.play(...mobjects.map((m) => new FadeIn(m, { runTime: time })));
  };
  const span = `${hhmm(data.wall.from)} to ${hhmm(data.wall.to)}`;
  const title = data.kind === 'gap' ? `${span} does not happen` : `${span} happens twice`;
  await show([
    text(`New York, ${day(data.date)} ${data.date.year}`, 0, 3.35, DIM, 0.36),
    text(title, 0, 2.6, INK, 0.5),
  ]);

  // One tick per elapsed hour, with what the wall clock reads there.
  const x = (instant) => LEFT + STEP * (Number(instant.epochMilliseconds - data.hourly[0].epochMilliseconds) / 3_600_000);
  const last = data.hourly.at(-1);
  const axis = new Line([LEFT, AXIS_Y, 0], [x(last), AXIS_Y, 0], { strokeColor: DIM, strokeWidth: 3 });
  const dot = new Dot({ point: [LEFT, AXIS_Y, 0], radius: 0.13, fillColor: ACCENT, fillOpacity: 1 });
  await show([axis, dot, text('wall clock, one tick per hour that really passes', 0, -0.35, DIM, 0.28)]);
  for (const [i, hour] of data.hourly.entries()) {
    if (i) await scene.play(dot.animate({ runTime: 0.55, rateFunc: (t) => t }).moveTo([x(hour), AXIS_Y, 0]));
    const changed = hour.epochMilliseconds === data.transition.epochMilliseconds;
    const tick = new Line([x(hour), AXIS_Y - 0.14, 0], [x(hour), AXIS_Y + 0.14, 0], { strokeColor: changed ? ACCENT : DIM, strokeWidth: 3 });
    await show([tick, text(clock(hour), x(hour), 0.62, changed ? ACCENT : INK, 0.34), text(hour.offset, x(hour), 0.2, DIM, 0.24)], 0.2);
  }

  // The daily job, under each policy.
  const option = data.kind === 'gap' ? 'dstGap' : 'dstOverlap';
  await show([text(`A job every day at ${hhmm(data.at)}`, 0, -1.2, INK, 0.42)]);
  for (const [i, [policy, runs]] of Object.entries(data.daily).entries()) {
    const [what, color] = outcome(data, runs);
    await show([text(`${option}: "${policy}"`, -3.1, -1.95 - i * 0.65, DIM, 0.32), text(what, 2.8, -1.95 - i * 0.65, color, 0.32)]);
    await scene.wait(0.6);
  }
  await scene.wait(3);
  await scene.play(...shown.map((m) => new FadeOut(m, { runTime: 0.4 })));
}

class DaylightSaving extends Scene {
  async construct() {
    await part(this, springForward);
    await part(this, fallBack);
  }
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dst-'));
try {
  const full = path.join(tmp, 'full.gif');
  await render(DaylightSaving, { output: full, format: 'gif', encoder: 'js', pixelWidth: 800, pixelHeight: 450, fps: 10, background: '#14161b' });
  const filter = '[0]split[a][b];[a]palettegen=max_colors=32[p];[b][p]paletteuse=dither=none:diff_mode=rectangle';
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', full, '-filter_complex', filter, OUT], { stdio: 'inherit' });
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(`${path.relative(process.cwd(), OUT)}: ${Math.round(fs.statSync(OUT).size / 1000)} kB`);
