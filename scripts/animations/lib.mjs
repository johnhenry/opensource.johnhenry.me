// Shared by the animations of the temporals section: colours, text, and writing a Scene as a GIF plus a still image.
// The still shows the last frame of every part, one below the other, for readers who prefer reduced motion.
//
// Needs ffmpeg on the PATH. ecmanim's own GIF encoder writes every frame in full (6 MB for dst.gif), and its ffmpeg one
// dithers the plain background; so ffmpeg writes the frames of the first one again, without dither and with only what changes.
// The site build does not run this, so the images are committed; keep a GIF under 1 MB.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FadeIn, FadeOut, Rectangle, Scene, Text, render } from '@johnhenry/ecmanim/node';

const OUT = path.resolve(import.meta.dirname, '../../public/temporals');
const FPS = 10;
export const INK = '#e8e6e3', DIM = '#8d929c', FAINT = '#3a3f4a', ACCENT = '#ffb454', OFF = '#ff6b6b', ON = '#7fd88f', COOL = '#7cb7ff';

/** Text centred on (x, y). Throws when it would run off the frame, which is 14.2 wide. */
export function text(string, x, y, color = INK, fontSize = 0.36) {
  const t = new Text(string, { point: [x, y, 0], fontSize, fillColor: color });
  if (Math.abs(x) + t.getWidth() / 2 > 7.05) throw new RangeError(`"${string}" does not fit the frame`);
  return t;
}
export const box = (x, y, width, height, color, fillOpacity = 1) =>
  new Rectangle({ width, height, point: [x, y, 0], fillColor: color, fillOpacity, strokeColor: color, strokeWidth: 2 });

export const monthDay = (d) => d.toLocaleString('en-US', { day: 'numeric', month: 'short' });
export const hhmm = (t) => t.toString().match(/(?:^|T)(\d\d:\d\d)/)[1];

/** Shows mobjects of one part of a scene, and clears them at its end. */
export class Part {
  #shown = [];
  constructor(scene) { this.scene = scene; }
  async show(mobjects, runTime = 0.4) {
    this.#shown.push(...mobjects);
    await this.scene.play(...mobjects.map((m) => new FadeIn(m, { runTime })));
  }
  async hide(mobjects, runTime = 0.2) {
    this.#shown = this.#shown.filter((m) => !mobjects.includes(m));
    await this.scene.play(...mobjects.map((m) => new FadeOut(m, { runTime })));
  }
  /** Hold the finished picture, note it for the still, and clear it. */
  async end(seconds = 3) {
    await this.scene.wait(seconds);
    this.scene.stills.push(this.scene.time - seconds / 2);
    await this.hide(this.#shown, 0.4);
  }
}

/** Write public/temporals/<name>.gif and <name>-still.png from `parts`: async functions that draw into a Part. */
export async function animate(name, parts) {
  const stills = [];
  class Animation extends Scene {
    async construct() {
      stills.length = 0;
      this.stills = stills;
      for (const part of parts) await part(new Part(this), this);
    }
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `${name}-`)); // ecmanim leaves pieces next to its output
  try {
    const full = path.join(tmp, 'full.gif');
    const ffmpeg = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', full, ...args], { stdio: 'inherit' });
    await render(Animation, { output: full, format: 'gif', encoder: 'js', pixelWidth: 800, pixelHeight: 450, fps: FPS, background: '#14161b' });
    const gif = path.join(OUT, `${name}.gif`);
    ffmpeg(['-filter_complex', '[0]split[a][b];[a]palettegen=max_colors=32[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', gif]);
    const frames = stills.map((t) => Math.round(t * FPS));
    ffmpeg(['-vf', `select='${frames.map((n) => `eq(n,${n})`).join('+')}',tile=1x${frames.length}`, '-frames:v', '1', path.join(OUT, `${name}-still.png`)]);
    console.log(`${name}.gif: ${Math.round(fs.statSync(gif).size / 1000)} kB; still: ${frames.length} part(s), 800x${450 * frames.length}`);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
