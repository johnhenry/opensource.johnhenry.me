/**
 * Ecmanim Stage, "Legible labels" tab.
 *
 * Six chart endpoint labels crowd the same few units of the frame. The same scene is placed three ways and measured:
 *   native      nothing corrects the authored positions
 *   stacking    ecmanim's built-in `stackingSolver` (ordered, keeps a gap, centred on the union)
 *   constrain   `createTopLeftSolver()` from `@johnhenry/constrain/ecmanim`, wrapped by ecmanim's `adaptTopLeftSolver`
 * `attachPlacementHook` runs the solver every frame; `inspectFrame` reports overlaps and clipping on the placed labels.
 * The scene's source is generated from the controls and compiled with `new Function` (as on the Stage tab), so the text
 * beside the canvas is exactly what runs.
 */

type Lib = typeof import('@johnhenry/ecmanim/browser');
type Mods = Record<string, Record<string, unknown>>;

export type Strategy = 'native' | 'stacking' | 'constrain';
export const STRATEGIES: Strategy[] = ['native', 'stacking', 'constrain'];

export interface LabelsState {
  strategy: Strategy;
  /** how many series are drawn (3 is the recorded fixture, 6 is crowded) */
  n: number;
  /** label font size, scene units */
  font: number;
  /** minimum gap between labels, scene units */
  gap: number;
  leaders: boolean;
  /** draw the inspect report's problem boxes into the frame */
  overlay: boolean;
  /** add a second, contradictory pin half way through (constrain only) */
  pin: boolean;
}

export const LABELS_DEFAULTS: LabelsState = { strategy: 'constrain', n: 6, font: 0.4, gap: 0.1, leaders: true, overlay: true, pin: false };

export function cleanLabelsState(s: Partial<LabelsState> | undefined): LabelsState {
  const d = LABELS_DEFAULTS;
  const num = (v: unknown, lo: number, hi: number, fb: number) => {
    const x = Number(v);
    return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : fb;
  };
  return {
    strategy: STRATEGIES.includes(s?.strategy as Strategy) ? (s!.strategy as Strategy) : d.strategy,
    n: Math.round(num(s?.n, 3, 6, d.n)),
    font: num(s?.font, 0.3, 0.6, d.font),
    gap: num(s?.gap, 0, 0.4, d.gap),
    leaders: typeof s?.leaders === 'boolean' ? s.leaders : d.leaders,
    overlay: typeof s?.overlay === 'boolean' ? s.overlay : d.overlay,
    pin: typeof s?.pin === 'boolean' ? s.pin : d.pin,
  };
}

const SERIES = [
  { id: 'north', text: 'North 72.4', end: 72.4, from: 70.4, color: '#58C4DD' },
  { id: 'east', text: 'East 72.1', end: 72.1, from: 70.9, color: '#83C167' },
  { id: 'south', text: 'South 71.8', end: 71.8, from: 71.5, color: '#FF8080' },
  { id: 'west', text: 'West 71.6', end: 71.6, from: 70.6, color: '#FFFF00' },
  { id: 'central', text: 'Central 71.3', end: 71.3, from: 71.9, color: '#C586C0' },
  { id: 'remote', text: 'Remote 71.0', end: 71.0, from: 71.2, color: '#FF9F40' },
];

/** The scene's source for a set of controls. Every line of it is run. */
export function labelsSource(o: LabelsState): string {
  const series = SERIES.slice(0, o.n);
  const con = o.strategy === 'constrain';
  const sol =
    o.strategy === 'stacking'
      ? `    // ordered top to bottom by where each label points; centred on where they sit now
    const order = [...ends].sort((a, b) => b.y - a.y).map((e) => mobjectId(labels[e.i]));
    const solver = stackingSolver({ gap: GAP, order });`
      : con
        ? `    // constrain solves in a top-left, Y-down container; ecmanim converts the problem and the answer
    const solver = adaptTopLeftSolver(createTopLeftSolver(), {
      fingerprint: "orrery-labels",
      rules: (problem) => ({
        gap: GAP,
        // each label aims its vertical centre at its own endpoint
        anchors: Object.fromEntries(problem.items.map((it) => {
          const e = ends.find((x) => x.id === it.name);
          return [it.id, { x: e.x, y: e.y }];
        })),${o.pin ? `
        pins: { ...pins },` : ''}
      }),
    });`
        : '';
  return `import { Scene, Text, Dot, Line, Rectangle, RED } from "@johnhenry/ecmanim/browser";
import { attachPlacementHook, stackingSolver, adaptTopLeftSolver, inspectFrame,
  mobjectId, measureBounds } from "@johnhenry/ecmanim/measure";${con ? `
import { createTopLeftSolver } from "@johnhenry/constrain/ecmanim";` : ''}

const SAFE = { x: -6.7, y: -3.6, width: 13.4, height: 7.2 };   // labels must stay inside
const GAP = ${o.gap};
const SERIES = ${JSON.stringify(series.map(({ id, text, end, from, color }) => ({ id, text, end, from, color })))};
const Y = (v) => (v - 71.5) * 0.9;

class LegibleLabels extends Scene {
  async construct() {
    const labels = [], ends = [], leaders = [], pins = {};
    SERIES.forEach((s, i) => {
      const x = 3.2, y = Y(s.end);
      this.add(new Line([-5.8, Y(s.from), 0], [x, y, 0], { color: s.color, strokeWidth: 3 }), new Dot({ point: [x, y, 0], radius: 0.07, color: s.color }));
      const t = new Text(s.text, { fontSize: ${o.font}, color: s.color });
      t.moveTo([x + 0.3 + t.getWidth() / 2, y, 0]);
      t.name = s.id;                                  // the solver matches items to endpoints by name
      labels.push(t); ends.push({ i, id: s.id, x, y }); this.add(t);${o.leaders ? `
      // a leader that follows its label: this updater runs after the placement hook, so there is no one-frame lag
      const ln = new Line([x, y, 0], [x + 0.3, y, 0], { color: s.color, strokeWidth: 2 });
      ln.addUpdater(() => {
        const r = measureBounds(t).collision.rect;
        ln.putStartAndEndOn([x, y, 0], [r.x - 0.05, r.y + r.height / 2, 0]);
      }, { stage: "after-placement" });
      leaders.push(ln); this.add(ln);` : ''}
    });
    const native = labels.map((l) => l.getCenter());
${sol}${o.strategy !== 'native' ? `
    let result = null;
    const hook = attachPlacementHook(this, { targets: labels, solver, safeArea: SAFE, onResult: (r) => { result = r; } });` : ''}
    await this.wait(0.4);${con && o.pin ? `
    // two labels pinned to the same corner: no layout can satisfy both, so the plan is rejected and the last good one kept
    const r0 = measureBounds(labels[0]).collision.rect;
    pins[mobjectId(labels[0])] = { x: r0.x, y: r0.y };
    pins[mobjectId(labels[1])] = { x: r0.x, y: r0.y };
    await this.wait(0.4);` : ''}
    const report = inspectFrame(labels);
    ${o.overlay ? `for (const p of report.problems) for (const b of p.bounds) {
      const box = new Rectangle({ width: b.width, height: b.height, color: RED, fillOpacity: 0.16, strokeWidth: 2 });
      box.moveTo([b.x + b.width / 2, b.y + b.height / 2, 0]); this.add(box);
    }
    await this.wait(0.15);
    ` : ''}this.out = { report, result: ${o.strategy !== 'native' ? 'result' : 'null'}, labels, ends, native };
  }
}`;
}

export interface LabelsOutcome {
  strategy: Strategy;
  overlaps: number;
  cut: number;
  small: number;
  other: number;
  problems: Array<{ check: string; severity: string; message: string }>;
  displacement: number;
  minGap: number;
  insideSafe: boolean;
  hook: { ok: boolean; outcome: string; reason?: string; category?: string; rules?: string[] } | null;
  ms: number;
}

const SAFE = { x: -6.7, y: -3.6, width: 13.4, height: 7.2 };

/** Read the numbers off a finished scene (`scene.out` is set by the generated source). */
export function readOutcome(measure: typeof import('@johnhenry/ecmanim/measure'), scene: any, strategy: Strategy, ms: number): LabelsOutcome | null {
  const out = scene?.out;
  if (!out) return null;
  const report = out.report as import('@johnhenry/ecmanim/measure').InspectReport;
  const count = (c: string) => report.problems.filter((p) => p.check === c).length;
  const rects: Array<{ x: number; y: number; width: number; height: number }> = out.labels.map((l: any) => (measure.measureBounds(l).collision as any).rect);
  let disp = 0;
  out.labels.forEach((l: any, i: number) => {
    const c = l.getCenter();
    disp += Math.abs(c[0] - out.native[i][0]) + Math.abs(c[1] - out.native[i][1]);
  });
  const sorted = [...rects].sort((a, b) => b.y - a.y);
  let minGap = Infinity;
  for (let i = 0; i + 1 < sorted.length; i++) minGap = Math.min(minGap, sorted[i].y - (sorted[i + 1].y + sorted[i + 1].height));
  const inside = rects.every((r) => r.x >= SAFE.x - 1e-9 && r.y >= SAFE.y - 1e-9 && r.x + r.width <= SAFE.x + SAFE.width + 1e-9 && r.y + r.height <= SAFE.y + SAFE.height + 1e-9);
  const r = out.result as any;
  let rules: string[] | undefined;
  const conflict = r?.detail?.conflict ?? r?.detail?.detail?.conflict;
  if (conflict?.rules) rules = (conflict.rules as any[]).map((x) => (typeof x === 'string' ? x : x?.name ?? x?.id ?? JSON.stringify(x)));
  const overlaps = count('text-overlap');
  const cut = count('cut') + count('off-screen');
  const small = count('small-text');
  return {
    strategy, overlaps, cut, small, other: report.problems.length - overlaps - cut - small,
    problems: report.problems.map((p) => ({ check: p.check, severity: p.severity, message: p.message })),
    displacement: disp, minGap: Number.isFinite(minGap) ? minGap : 0, insideSafe: inside,
    hook: r ? { ok: !!r.ok, outcome: r.outcome, reason: r.reason, category: r.category, rules } : null,
    ms,
  };
}

export interface LabelsDeps {
  lib: Lib;
  mods: Mods;
  measure: typeof import('@johnhenry/ecmanim/measure');
  compile: (mods: Mods, source: string) => any;
  highlight: (src: string) => string;
  /** paint a scene on the canvas (real-time, cancellable), resolving to the finished scene */
  paint: (SceneClass: any, canvas: HTMLCanvasElement, isCancelled: () => boolean) => Promise<any>;
  isCancelled: (e: unknown) => boolean;
}

const fmt = (n: number) => (Math.abs(n) < 5e-4 ? '0' : n.toFixed(3));

/** Run a scene with no drawing (the placement hook, solver and inspector still run, frame by frame). */
async function runHeadless(deps: LabelsDeps, state: LabelsState): Promise<LabelsOutcome | null> {
  const t0 = performance.now();
  const SceneClass = deps.compile(deps.mods, labelsSource({ ...state, overlay: false }));
  const camera = new deps.lib.Camera({ pixelWidth: 640, pixelHeight: 360 });
  const scene: any = deps.lib.makeScene(SceneClass, { fps: 30, camera });
  scene.frameHandler = async () => {};
  await deps.lib.runConstruct(SceneClass, scene);
  return readOutcome(deps.measure, scene, state.strategy, performance.now() - t0);
}

/** Mount the Legible labels tab into `container`; returns the tab handle. */
export function mountLabelsTab(
  container: HTMLElement,
  deps: LabelsDeps,
  initial: LabelsState,
  onChange: (s: LabelsState) => void,
): { pause(): void; dispose(): void } {
  let state = cleanLabelsState(initial);
  container.innerHTML = `
    <div class="em-bar panel">
      <div class="em-picker em-lb-strategy" role="tablist" aria-label="placement strategy"></div>
      <div class="em-controls em-lb-controls">
        <label class="em-speed">series <input type="range" class="em-lb-n" min="3" max="6" step="1"> <span class="chip em-lb-n-v"></span></label>
        <label class="em-speed">font <input type="range" class="em-lb-font" min="0.3" max="0.6" step="0.02"> <span class="chip em-lb-font-v"></span></label>
        <label class="em-speed">gap <input type="range" class="em-lb-gap" min="0" max="0.4" step="0.02"> <span class="chip em-lb-gap-v"></span></label>
        <label class="chip em-lb-check"><input type="checkbox" class="em-lb-leaders"> leader lines</label>
        <label class="chip em-lb-check"><input type="checkbox" class="em-lb-overlay"> inspect overlay</label>
        <label class="chip em-lb-check em-lb-pin-wrap" title="Pin two labels to the same corner: constrain says no, ecmanim keeps the last good layout"><input type="checkbox" class="em-lb-pin"> conflicting pin</label>
        <button class="btn primary em-lb-replay">↻ Replay</button>
      </div>
    </div>
    <div class="em-main">
      <div class="em-stage">
        <div class="em-canvas-wrap">
          <canvas width="1280" height="720"></canvas>
          <div class="em-loading"><div class="em-spinner"></div><span>placing labels…</span></div>
        </div>
        <p class="em-note em-lb-note"></p>
        <div class="em-lb-report panel" aria-live="polite">
          <div class="em-lb-stats"></div>
          <div class="em-lb-hook"></div>
          <ul class="em-gate-list em-lb-problems"></ul>
        </div>
        <table class="em-lb-table" aria-label="the three strategies on the same scene">
          <thead><tr><th>strategy</th><th>overlapping pairs</th><th>clipped</th><th>total movement</th><th>smallest gap</th><th>inside safe area</th><th>solve + run</th></tr></thead>
          <tbody></tbody>
        </table>
        <div class="em-explain">
          <b>What's happening</b>
          <p>The labels start where an author would put them, right of each line's end, and six endpoints sit within 1.4 units of
          each other, so they pile up. <code>attachPlacementHook</code> hands the measured labels to a solver every frame and applies
          the answer atomically, or keeps the last good layout when the solver says no. <b>stacking</b> is ecmanim's built-in solver;
          <b>constrain</b> is Constrain's <code>createTopLeftSolver()</code> behind <code>adaptTopLeftSolver</code>, which converts
          ecmanim's centred Y-up rectangles to Constrain's top-left container and back, so neither library imports the other.
          <code>inspectFrame</code> then reports what is still overlapping or cut off, and the table reruns all three strategies
          headless on the same scene.</p>
        </div>
      </div>
      <div class="em-code-col">
        <div class="em-code-head"><span class="chip">LegibleLabels.ts</span><span class="em-code-hint">compiled live from this text</span></div>
        <pre class="code em-code em-lb-code"></pre>
        <pre class="code em-err em-lb-err" hidden></pre>
      </div>
    </div>`;

  const $ = <T extends Element>(s: string) => container.querySelector(s) as T;
  const picker = $<HTMLDivElement>('.em-lb-strategy');
  const canvas = $<HTMLCanvasElement>('canvas');
  const loading = $<HTMLDivElement>('.em-loading');
  const codeEl = $<HTMLPreElement>('.em-lb-code');
  const errEl = $<HTMLPreElement>('.em-lb-err');
  const noteEl = $<HTMLParagraphElement>('.em-lb-note');
  const statsEl = $<HTMLDivElement>('.em-lb-stats');
  const hookEl = $<HTMLDivElement>('.em-lb-hook');
  const probEl = $<HTMLUListElement>('.em-lb-problems');
  const tbody = $<HTMLTableSectionElement>('.em-lb-table tbody');
  const nIn = $<HTMLInputElement>('.em-lb-n');
  const fontIn = $<HTMLInputElement>('.em-lb-font');
  const gapIn = $<HTMLInputElement>('.em-lb-gap');
  const leadersIn = $<HTMLInputElement>('.em-lb-leaders');
  const overlayIn = $<HTMLInputElement>('.em-lb-overlay');
  const pinIn = $<HTMLInputElement>('.em-lb-pin');
  const pinWrap = $<HTMLLabelElement>('.em-lb-pin-wrap');
  const replay = $<HTMLButtonElement>('.em-lb-replay');

  let disposed = false;
  let gen = 0;
  let timer: number | undefined;
  const listeners: Array<() => void> = [];
  const on = (el: EventTarget, ev: string, fn: EventListener) => { el.addEventListener(ev, fn); listeners.push(() => el.removeEventListener(ev, fn)); };

  const ctx0 = canvas.getContext('2d')!;
  ctx0.fillStyle = '#0b0f1c';
  ctx0.fillRect(0, 0, canvas.width, canvas.height);

  const NOTES: Record<Strategy, string> = {
    native: 'Native: nothing corrects the authored positions, so the labels pile on top of each other. The red boxes are inspectFrame\'s text-overlap findings.',
    stacking: 'Stacking: the built-in solver spreads the labels in order with the gap kept, centred on where they were. Fewer overlaps, but every label moves.',
    constrain: 'Constrain: each label keeps its x and aims its vertical centre at its own endpoint, in order, with the gap kept, so it moves as little as the rules allow. Pin conflict shows the rejected plan keeping the last good layout.',
  };

  for (const s of STRATEGIES) {
    const b = document.createElement('button');
    b.className = 'em-tab';
    b.textContent = s;
    b.dataset.id = s;
    on(b, 'click', () => { state = { ...state, strategy: s }; changed(); });
    picker.appendChild(b);
  }

  function syncControls() {
    picker.querySelectorAll<HTMLButtonElement>('.em-tab').forEach((b) => b.classList.toggle('active', b.dataset.id === state.strategy));
    nIn.value = String(state.n); $<HTMLSpanElement>('.em-lb-n-v').textContent = String(state.n);
    fontIn.value = String(state.font); $<HTMLSpanElement>('.em-lb-font-v').textContent = state.font.toFixed(2);
    gapIn.value = String(state.gap); $<HTMLSpanElement>('.em-lb-gap-v').textContent = state.gap.toFixed(2);
    leadersIn.checked = state.leaders;
    overlayIn.checked = state.overlay;
    pinIn.checked = state.pin;
    pinIn.disabled = state.strategy !== 'constrain';
    pinWrap.classList.toggle('disabled', pinIn.disabled);
    noteEl.textContent = NOTES[state.strategy];
    codeEl.innerHTML = deps.highlight(labelsSource(state));
  }

  function changed() {
    state = cleanLabelsState(state);
    syncControls();
    onChange(state);
    clearTimeout(timer);
    timer = window.setTimeout(() => void run(), 120);
  }

  const bind = (el: HTMLInputElement, key: keyof LabelsState, parse: (e: HTMLInputElement) => unknown) =>
    on(el, 'input', () => { state = { ...state, [key]: parse(el) } as LabelsState; changed(); });
  bind(nIn, 'n', (e) => Number(e.value));
  bind(fontIn, 'font', (e) => Number(e.value));
  bind(gapIn, 'gap', (e) => Number(e.value));
  bind(leadersIn, 'leaders', (e) => e.checked);
  bind(overlayIn, 'overlay', (e) => e.checked);
  bind(pinIn, 'pin', (e) => e.checked);
  on(replay, 'click', () => void run());

  function showOutcome(o: LabelsOutcome | null) {
    if (!o) { statsEl.textContent = 'no result'; return; }
    const chip = (label: string, v: string, bad: boolean) => `<span class="chip ${bad ? 'em-fail' : 'em-ok'}">${label} <b>${v}</b></span>`;
    statsEl.innerHTML = [
      chip('overlapping pairs', String(o.overlaps), o.overlaps > 0),
      chip('clipped', String(o.cut), o.cut > 0),
      chip('small text', String(o.small), o.small > 0),
      chip('inside safe area', o.insideSafe ? 'yes' : 'no', !o.insideSafe),
      `<span class="chip">movement <b>${fmt(o.displacement)}</b></span>`,
      `<span class="chip">smallest gap <b>${fmt(o.minGap)}</b></span>`,
    ].join(' ');
    if (!o.hook) {
      hookEl.innerHTML = '<span class="chip">no placement hook</span> <span class="em-lb-dim">the authored positions are drawn as they are</span>';
    } else {
      const h = o.hook;
      hookEl.innerHTML = `<span class="chip ${h.ok ? 'em-ok' : 'em-fail'}">hook <b>${h.ok ? 'ok' : 'rejected'}</b></span> <span class="chip">outcome <b>${h.outcome}</b></span>`
        + (h.reason ? ` <span class="chip">reason <b>${h.reason}</b></span>` : '')
        + (h.category ? ` <span class="chip">category <b>${h.category}</b></span>` : '')
        + (h.rules?.length ? ` <span class="em-lb-dim">conflicting rules: ${h.rules.map((r) => `<code>${r}</code>`).join(', ')}</span>` : '');
    }
    probEl.innerHTML = '';
    if (!o.problems.length) {
      const li = document.createElement('li');
      li.className = 'em-gate ok';
      li.innerHTML = '<b>inspectFrame</b><span>no overlaps, no clipping: every label is legible</span>';
      probEl.appendChild(li);
    }
    for (const p of o.problems.slice(0, 6)) {
      const li = document.createElement('li');
      li.className = 'em-gate fail';
      const b = document.createElement('b'); b.textContent = p.check;
      const s = document.createElement('span'); s.textContent = p.message;
      li.append(b, s);
      probEl.appendChild(li);
    }
    if (o.problems.length > 6) {
      const li = document.createElement('li');
      li.className = 'em-gate';
      li.innerHTML = `<b>…</b><span>${o.problems.length - 6} more</span>`;
      probEl.appendChild(li);
    }
  }

  function showTable(rows: Array<LabelsOutcome | null>) {
    tbody.innerHTML = '';
    for (const o of rows) {
      if (!o) continue;
      const tr = document.createElement('tr');
      if (o.strategy === state.strategy) tr.className = 'current';
      const cells = [o.strategy, String(o.overlaps), String(o.cut), fmt(o.displacement), fmt(o.minGap), o.insideSafe ? 'yes' : 'no', `${Math.round(o.ms)} ms`];
      for (const c of cells) { const td = document.createElement('td'); td.textContent = c; tr.appendChild(td); }
      tbody.appendChild(tr);
    }
  }

  async function run() {
    if (disposed) return;
    gen++;
    const my = gen;
    errEl.hidden = true;
    replay.disabled = true;
    try {
      const t0 = performance.now();
      const SceneClass = deps.compile(deps.mods, labelsSource(state));
      const scene = await deps.paint(SceneClass, canvas, () => disposed || gen !== my);
      if (disposed || gen !== my) return;
      const o = readOutcome(deps.measure, scene, state.strategy, performance.now() - t0);
      showOutcome(o);
      loading.remove();
      // the same scene under every strategy, with no drawing, for the comparison table
      const rows: Array<LabelsOutcome | null> = [];
      for (const s of STRATEGIES) {
        if (disposed || gen !== my) return;
        rows.push(s === state.strategy && o ? o : await runHeadless(deps, { ...state, strategy: s }));
      }
      if (disposed || gen !== my) return;
      showTable(rows);
    } catch (e) {
      if (deps.isCancelled(e) || disposed || gen !== my) return;
      errEl.hidden = false;
      errEl.textContent = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
      loading.remove();
    } finally {
      if (!disposed && gen === my) replay.disabled = false;
    }
  }

  syncControls();
  void run();

  return {
    pause() { gen++; replay.disabled = false; },
    dispose() {
      disposed = true;
      gen++;
      clearTimeout(timer);
      for (const off of listeners) off();
    },
  };
}
