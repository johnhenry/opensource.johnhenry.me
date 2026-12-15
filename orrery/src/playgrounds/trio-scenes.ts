/**
 * Trio Desk, the scenes. Each function is a pure draw: (frame size, window data, placement mode, time) -> pixels + a report.
 * Nothing is kept between draws, so the same desk state always paints the same labels (undo, redo and replay rely on it).
 *
 * Labels are placed the way the Ecmanim Stage's "Legible labels" tab does it: ecmanim 0.18's `attachPlacementHook` hands the
 * measured labels to a solver and applies the answer atomically (or keeps the last good layout when it says no):
 *   constrain   `createTopLeftSolver()` from `@johnhenry/constrain/ecmanim`, wrapped by ecmanim's `adaptTopLeftSolver`
 *   stacking    ecmanim's own `stackingSolver`
 *   native      no hook: the authored positions stand
 * `inspectFrame` then counts the overlaps and clipped labels that are left. The hook is evaluated once per draw
 * (`hook.evaluate()`), so a window resize or a moving body costs one solve, not a timeline.
 */

export type Lib = typeof import('@johnhenry/ecmanim/browser');
export type MeasureLib = typeof import('@johnhenry/ecmanim/measure');
export interface Env { lib: Lib; m: MeasureLib; createTopLeftSolver: () => any }

export type Mode = 'constrain' | 'stacking' | 'native';
export const MODES: Mode[] = ['constrain', 'stacking', 'native'];
export type Kind = 'chart' | 'title' | 'orbit';
export const KINDS: Kind[] = ['chart', 'title', 'orbit'];

/** The scene state a window carries in its own `data` (plain JSON, so it is saved, undone and replayed with the desk). */
export interface SceneData { n: number; run: boolean; pin: boolean }
export const DATA_DEFAULTS: Record<Kind, SceneData> = {
  chart: { n: 6, run: false, pin: false },
  title: { n: 3, run: false, pin: false },
  orbit: { n: 4, run: true, pin: false },
};
export function cleanData(kind: Kind, raw: unknown): SceneData {
  const d = DATA_DEFAULTS[kind];
  const o = (raw && typeof raw === 'object' ? raw : {}) as Partial<SceneData>;
  const lim: Record<Kind, [number, number]> = { chart: [3, 6], title: [1, 3], orbit: [2, 4] };
  const n = Number(o.n);
  return {
    n: Number.isFinite(n) ? Math.min(lim[kind][1], Math.max(lim[kind][0], Math.round(n))) : d.n,
    run: typeof o.run === 'boolean' ? o.run : d.run,
    pin: typeof o.pin === 'boolean' ? o.pin : d.pin,
  };
}

/** The shared result contract, as each library reports it. */
export interface Contract { ok: boolean; outcome: string; reason?: string; category?: string }
export interface SceneReport {
  w: number; h: number;
  labels: number; overlaps: number; cut: number; moved: number;
  ms: number;
  hook: Contract | null;
}

/** Pixels per scene unit: a window that is smaller shows a smaller part of the world, so labels really do get crowded. */
export const UNIT = 56;
const BG = '#0b0f1c';
const INK = '#cfd8ee';
const DIM = '#5b6784';

export const SERIES = [
  { id: 'north', text: 'North 72.4', end: 72.4, from: 70.6, color: '#58C4DD' },
  { id: 'east', text: 'East 72.1', end: 72.1, from: 71.1, color: '#83C167' },
  { id: 'south', text: 'South 71.8', end: 71.8, from: 71.6, color: '#FF8080' },
  { id: 'west', text: 'West 71.6', end: 71.6, from: 70.9, color: '#FFFF00' },
  { id: 'central', text: 'Central 71.3', end: 71.3, from: 72.0, color: '#C586C0' },
  { id: 'remote', text: 'Remote 71.0', end: 71.0, from: 71.3, color: '#FF9F40' },
];
export const BODIES = [
  { id: 'io', text: 'Io', k: 0.34, w: 1, color: '#58C4DD' },
  { id: 'europa', text: 'Europa', k: 0.52, w: 0.5, color: '#83C167' },
  { id: 'ganymede', text: 'Ganymede', k: 0.72, w: 0.25, color: '#FF8080' },
  { id: 'callisto', text: 'Callisto', k: 0.92, w: 0.125, color: '#FF9F40' },
];

type P = { x: number; y: number };
interface Placed { label: any; anchor: P }

/** Pins that no layout can satisfy: two labels at one corner. The hook rejects the plan and keeps the last good layout. */
function conflictPins(m: MeasureLib, labels: any[], at: P): Record<string, P> {
  const out: Record<string, P> = {};
  for (const l of labels.slice(0, 2)) out[m.mobjectId(l)] = at;
  return out;
}

function place(env: Env, scene: any, camera: any, labels: any[], anchors: Record<string, P>, mode: Mode, gap: number, pins?: Record<string, P>) {
  const { m } = env;
  const f = { x: -camera.frameWidth / 2, y: -camera.frameHeight / 2, width: camera.frameWidth, height: camera.frameHeight };
  const safe = { x: f.x + 0.15, y: f.y + 0.15, width: f.width - 0.3, height: f.height - 0.3 };
  if (mode === 'native') return { hook: null as any, safe };
  let solver: any;
  if (mode === 'stacking') {
    const order = [...labels].sort((a, b) => anchors[b.name].y - anchors[a.name].y).map((l) => m.mobjectId(l));
    solver = m.stackingSolver({ gap, order });
  } else {
    solver = m.adaptTopLeftSolver(env.createTopLeftSolver(), {
      fingerprint: 'orrery-trio',
      rules: (problem: any) => ({
        gap,
        anchors: Object.fromEntries(problem.items.map((it: any) => [it.id, anchors[it.name]])),
        ...(pins ? { pins } : {}),
      }),
    });
  }
  const hook = m.attachPlacementHook(scene, { targets: labels, solver, safeArea: safe });
  return { hook, safe };
}

function finish(env: Env, scene: any, camera: any, labels: any[], authored: Map<any, number[]>, hook: any, t0: number, w: number, h: number): SceneReport {
  const { m } = env;
  let contract: Contract | null = null;
  if (hook) {
    const r = hook.evaluate();
    contract = { ok: !!r.ok, outcome: String(r.outcome), ...(r.ok ? {} : { reason: String((r as any).reason), category: String((r as any).category) }) };
  }
  const rep = m.inspectFrame(labels, { camera, minTextPx: 0 });
  const count = (c: string) => rep.problems.filter((p: any) => p.check === c).length;
  let moved = 0;
  for (const l of labels) {
    const a = authored.get(l)!;
    const c = l.getCenter();
    moved += Math.abs(c[0] - a[0]) + Math.abs(c[1] - a[1]);
  }
  return { w, h, labels: labels.length, overlaps: count('text-overlap'), cut: count('cut') + count('off-screen'), moved, ms: 0, hook: contract };
}

function paint(env: Env, canvas: HTMLCanvasElement, camera: any, scene: any) {
  const ctx = canvas.getContext('2d')!;
  const renderer = new env.lib.CanvasRenderer(ctx, camera);
  renderer.renderScene(scene.mobjects);
}

function newScene(env: Env, w: number, h: number, dpr: number) {
  const camera = new env.lib.Camera({ pixelWidth: Math.round(w * dpr), pixelHeight: Math.round(h * dpr), frameWidth: w / UNIT, frameHeight: h / UNIT, background: BG });
  const scene: any = new env.lib.Scene({ fps: 30, camera });
  return { camera, scene };
}

/** A leader from a label back to the point it names; it follows the placed label. */
function leader(env: Env, from: P, label: any, color: string) {
  const r = (env.m.measureBounds(label).collision as any).rect;
  const nearX = Math.min(Math.max(from.x, r.x), r.x + r.width);
  const nearY = Math.min(Math.max(from.y, r.y), r.y + r.height);
  return new env.lib.Line([from.x, from.y, 0], [nearX, nearY, 0], { color, strokeWidth: 1.5, strokeOpacity: 0.6 });
}

/* ───────── chart: six endpoint labels crowded at the right edge of a line chart ───────── */
function drawChart(env: Env, canvas: HTMLCanvasElement, w: number, h: number, dpr: number, data: SceneData, mode: Mode): SceneReport {
  const { lib } = env;
  const { camera, scene } = newScene(env, w, h, dpr);
  const fw = camera.frameWidth, fh = camera.frameHeight;
  const series = SERIES.slice(0, data.n);
  const FS = 0.27;
  const left = -fw / 2 + 0.45;
  const top = fh / 2 - 0.55, bottom = -fh / 2 + 0.55;
  const Y = (v: number) => bottom + ((v - 69.6) / (73.2 - 69.6)) * (top - bottom);
  // the labels' column: as wide as the widest label, so the chart keeps its shape and the labels only compete with each other
  const probe = new lib.Text('Central 71.3', { fontSize: FS });
  const colW = probe.getWidth() + 0.6;
  const xEnd = Math.max(left + 1.2, fw / 2 - colW - 0.15);
  scene.add(new lib.Line([left, bottom, 0], [xEnd + 0.1, bottom, 0], { color: DIM, strokeWidth: 1.2 }));
  scene.add(new lib.Line([left, bottom, 0], [left, top, 0], { color: DIM, strokeWidth: 1.2 }));
  const labels: any[] = [], anchors: Record<string, P> = {}, ends: P[] = [], authored = new Map<any, number[]>();
  series.forEach((s) => {
    const e = { x: xEnd, y: Y(s.end) };
    scene.add(new lib.Line([left, Y(s.from), 0], [e.x, e.y, 0], { color: s.color, strokeWidth: 2.5 }), new lib.Dot({ point: [e.x, e.y, 0], radius: 0.06, color: s.color }));
    const t = new lib.Text(s.text, { fontSize: FS, color: s.color });
    t.moveTo([e.x + 0.22 + t.getWidth() / 2, e.y, 0]);
    t.name = s.id;
    authored.set(t, t.getCenter());
    anchors[s.id] = { x: t.getCenter()[0], y: t.getCenter()[1] };
    labels.push(t); ends.push(e); scene.add(t);
  });
  const pins = data.pin && mode === 'constrain' ? conflictPins(env.m, labels, { x: xEnd + 0.4, y: 0 }) : undefined;
  const { hook } = place(env, scene, camera, labels, anchors, mode, 0.06, pins);
  const rep = finish(env, scene, camera, labels, authored, hook, 0, w, h);
  labels.forEach((l, i) => scene.add(leader(env, ends[i], l, series[i].color)));
  paint(env, canvas, camera, scene);
  return rep;
}

/* ───────── title card: a headline, a line under it and three chips, authored on top of each other ───────── */
function drawTitle(env: Env, canvas: HTMLCanvasElement, w: number, h: number, dpr: number, data: SceneData, mode: Mode): SceneReport {
  const { lib } = env;
  const { camera, scene } = newScene(env, w, h, dpr);
  const fw = camera.frameWidth, fh = camera.frameHeight;
  const fit = (text: string, want: number, room: number) => {
    const wide = new lib.Text(text, { fontSize: want }).getWidth();
    return wide > room ? want * (room / wide) : want;
  };
  const room = fw - 0.6;
  const items = [
    { id: 'title', text: 'One Contract', fs: fit('One Contract', 0.62, room), color: '#ffffff', at: { x: 0, y: 0.18 } },
    { id: 'sub', text: 'three libraries, one result shape', fs: fit('three libraries, one result shape', 0.27, room), color: INK, at: { x: 0, y: 0.1 } },
    { id: 'ok', text: 'ok', fs: 0.27, color: '#83C167', at: { x: -0.7, y: 0 } },
    { id: 'outcome', text: 'outcome', fs: 0.27, color: '#58C4DD', at: { x: 0, y: 0 } },
    { id: 'category', text: 'category', fs: 0.27, color: '#FF9F40', at: { x: 0.7, y: 0 } },
  ].slice(0, 2 + data.n);
  const labels: any[] = [], anchors: Record<string, P> = {}, authored = new Map<any, number[]>();
  for (const it of items) {
    const t = new lib.Text(it.text, { fontSize: it.fs, color: it.color });
    t.moveTo([it.at.x, it.at.y, 0]);
    t.name = it.id;
    authored.set(t, t.getCenter());
    anchors[it.id] = { x: it.at.x, y: it.at.y };
    labels.push(t); scene.add(t);
  }
  const pins = data.pin && mode === 'constrain' ? conflictPins(env.m, labels, { x: -0.5, y: 0.2 }) : undefined;
  const { hook } = place(env, scene, camera, labels, anchors, mode, 0.12, pins);
  const rep = finish(env, scene, camera, labels, authored, hook, 0, w, h);
  // a rule under the headline, drawn where the headline landed
  const tr = (env.m.measureBounds(labels[0]).collision as any).rect;
  scene.add(new lib.Line([tr.x, tr.y - 0.1, 0], [tr.x + tr.width, tr.y - 0.1, 0], { color: '#58C4DD', strokeWidth: 2 }));
  void fh;
  paint(env, canvas, camera, scene);
  return rep;
}

/* ───────── orbit: moons on ellipses, each labelled with its speed; labels collide as the moons pass ───────── */
function drawOrbit(env: Env, canvas: HTMLCanvasElement, w: number, h: number, dpr: number, data: SceneData, mode: Mode, t: number): SceneReport {
  const { lib } = env;
  const { camera, scene } = newScene(env, w, h, dpr);
  const fw = camera.frameWidth, fh = camera.frameHeight;
  const bodies = BODIES.slice(0, data.n);
  const rx = fw / 2 - 1.0, ry = fh / 2 - 0.6;
  scene.add(new lib.Dot({ point: [0, 0, 0], radius: 0.12, color: '#FFFF00' }));
  const labels: any[] = [], anchors: Record<string, P> = {}, pos: P[] = [], authored = new Map<any, number[]>();
  bodies.forEach((b) => {
    scene.add(new lib.Ellipse({ width: 2 * rx * b.k, height: 2 * ry * b.k, color: DIM, strokeWidth: 1 }));
    const a = b.w * t * 0.9;
    const p = { x: rx * b.k * Math.cos(a), y: ry * b.k * Math.sin(a) };
    scene.add(new lib.Dot({ point: [p.x, p.y, 0], radius: 0.1, color: b.color }));
    const speed = (b.w * 7.2).toFixed(1);
    const lab = new lib.Text(`${b.text} ${speed}`, { fontSize: 0.25, color: b.color });
    lab.moveTo([p.x + 0.2 + lab.getWidth() / 2, p.y + 0.18, 0]);
    lab.name = b.id;
    authored.set(lab, lab.getCenter());
    anchors[b.id] = { x: lab.getCenter()[0], y: lab.getCenter()[1] };
    labels.push(lab); pos.push(p); scene.add(lab);
  });
  const pins = data.pin && mode === 'constrain' ? conflictPins(env.m, labels, { x: 0, y: 0 }) : undefined;
  const { hook } = place(env, scene, camera, labels, anchors, mode, 0.05, pins);
  const rep = finish(env, scene, camera, labels, authored, hook, 0, w, h);
  labels.forEach((l, i) => scene.add(leader(env, pos[i], l, bodies[i].color)));
  paint(env, canvas, camera, scene);
  return rep;
}

export function draw(env: Env, kind: Kind, canvas: HTMLCanvasElement, w: number, h: number, dpr: number, data: SceneData, mode: Mode, t: number): SceneReport {
  const t0 = performance.now();
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
  const rep = kind === 'chart' ? drawChart(env, canvas, w, h, dpr, data, mode)
    : kind === 'title' ? drawTitle(env, canvas, w, h, dpr, data, mode)
      : drawOrbit(env, canvas, w, h, dpr, data, mode, t);
  rep.ms = performance.now() - t0;
  return rep;
}

export const SCENE_TITLES: Record<Kind, string> = { chart: 'Chart: six crowded labels', title: 'Title card', orbit: 'Orbit: labels in motion' };
export const SCENE_INK = INK;
