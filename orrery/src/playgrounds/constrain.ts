import type { Playground } from '../registry';
import { createLayout, diffSnapshots, distribute, equal, prefer, type Layout, type Rect, type Rule } from '@johnhenry/constrain';
import * as R from '@johnhenry/constrain/recipes';
import { createBugReport, recordEdits, replay, verifyBugReport } from '@johnhenry/constrain/recording';
import { fromPort, hostSync, joinSync } from '@johnhenry/constrain/sync';
import { readValues } from '@johnhenry/constrain/core';
import { mountConverter, mountNonlinear, mountPalette } from './constrain.tabs';
import { readState, writeState, copyLink } from '../state';
import './constrain.css';

/**
 * Constraint Loom: four draggable rectangles held together by Constrain recipes.
 *
 * Every rule the visitor adds is a real recipe (`align`, `matchSize`, `adjacent`, `inside`, `centerIn`,
 * `aspectRatio`, `span`) added to a real `createLayout()`. The recipe spec is stored in the rule's own
 * `name`, so the layout is the single source of truth: undo, redo, toggling and deep links all fall out of it.
 * While a rectangle is dragged, `layout.simulate()` previews exactly what a commit would do (nothing is stored);
 * on release a named `layout.transaction()` commits it. A rejected rule is explained with `explainConflict()`
 * (via `transaction(..., { diagnose: true })`) and each repair is itself simulated before it is offered.
 * `distribute` and `prefer` sit in the same palette. Below the stage: `explain()` for an adjusted value, the snapshot and its
 * last diff, a recording with replay, and a read-only mirror fed by `hostSync`/`joinSync`. The other tabs are in `constrain.tabs.ts`.
 */

type Strength = 'required' | 'strong' | 'medium' | 'weak';
type Kind = 'align' | 'matchSize' | 'adjacent' | 'inside' | 'centerIn' | 'aspect' | 'span' | 'distribute' | 'prefer';
interface Opts { edge?: R.AlignEdge; dim?: 'width' | 'height' | 'both'; side?: R.AdjacentSide; gap?: number; al?: R.CrossAlign | ''; inset?: number; axis?: 'x' | 'y' | 'both'; ratio?: number; total?: number; value?: number }
/** What the visitor chose. `m` is the item first, then the anchor / members. Stored (plus a serial `n`) in each rule's `name`. */
interface Spec { k: Kind; m: string[]; st: Strength; o: Opts; off?: 1 }
interface Record_ { n: number; spec: Spec; ids: string[]; off: boolean }

const W = 720;
const H = 440;
const NAMES = ['photo', 'caption', 'badge', 'note'] as const;
const HUES: Record<string, number> = { photo: 200, caption: 150, badge: 38, note: 300 };
const DEFAULT_RECTS: Record<string, [number, number, number, number]> = {
  photo: [48, 48, 192, 108], caption: [48, 180, 192, 56], badge: [560, 28, 96, 40], note: [440, 236, 200, 110],
};
const DEFAULT_SPECS: Spec[] = [
  { k: 'matchSize', m: ['photo', 'caption'], st: 'required', o: { dim: 'width' } },
  { k: 'adjacent', m: ['caption', 'photo'], st: 'required', o: { side: 'below', gap: 16, al: 'start' } },
  { k: 'aspect', m: ['photo'], st: 'required', o: { ratio: 16 / 9 } },
  { k: 'inside', m: ['badge', 'container'], st: 'required', o: { inset: 12 } },
];
const KIND_LABEL: Record<Kind, string> = { align: 'align', matchSize: 'matchSize', adjacent: 'adjacent', inside: 'inside', centerIn: 'centerIn', aspect: 'aspectRatio', span: 'span', distribute: 'distribute', prefer: 'prefer' };
const TABS = ['layout', 'converter', 'palette', 'nonlinear'] as const;
type Tab = (typeof TABS)[number];

type AnyResult = { ok: boolean; outcome: string; reason?: string; category?: string; message?: string; detail?: unknown; edits?: Array<{ path: string | null; requested: number; accepted: number }>; values?: Record<string, Rect>; conflict?: Conflict | null };
interface Conflict { kind: string; minimal: boolean; rules: Array<{ id: string; name?: string; type: string; strength: string }>; bounds: Array<Record<string, unknown>>; edits: unknown[] }
interface Repair { label: string; hint: string; ok: boolean; outcome: string; values?: Record<string, Rect>; apply: (m: Layout<string>) => unknown }
interface Pending { spec: Spec; n: number; res: AnyResult; conflict: Conflict | null; repairs: Repair[] }

const esc = (s: unknown) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const num = (n: number) => (Math.round(n * 10) / 10).toString();

function describe(s: Spec): string {
  const [a, b] = s.m;
  const o = s.o;
  switch (s.k) {
    case 'align': return `align ${o.edge} · ${s.m.join(', ')}`;
    case 'matchSize': return `matchSize ${o.dim} · ${s.m.join(', ')}`;
    case 'adjacent': return `${a} ${o.side} ${b}, gap ${o.gap}${o.al ? ', ' + o.al : ''}`;
    case 'inside': return `${a} inside container, inset ${o.inset}`;
    case 'centerIn': return `centerIn ${a}, axis ${o.axis}`;
    case 'aspect': return `aspectRatio ${a} = ${Math.abs((o.ratio ?? 0) - 16 / 9) < 1e-9 ? '16:9' : num(o.ratio ?? 0)}`;
    case 'span': return `span ${a} over ${s.m.slice(1).join(', ')} (${o.axis}, inset ${o.inset})`;
    case 'distribute': return `distribute ${o.total} of ${o.dim} over ${s.m.join(', ')}`;
    case 'prefer': return `prefer ${a} ${o.dim} = ${o.value}`;
  }
}

function ref(L: Layout<string>, name: string) {
  return name === 'container' ? L.container : L.refs[name];
}

/** Turn a Spec into the real Constrain rule. The spec (plus serial) rides in the rule's `name`. */
function build(L: Layout<string>, spec: Spec, n: number, strength?: Strength): Rule | Rule[] {
  const name = JSON.stringify({ ...spec, n });
  const pref = { strength: strength ?? spec.st, name };
  const o = spec.o;
  const items = spec.m.map((x) => ref(L, x));
  switch (spec.k) {
    case 'align': return R.align(items as never, o.edge!, pref);
    case 'matchSize': return R.matchSize(items as never, { dimension: o.dim, ...pref });
    case 'adjacent': return R.adjacent(items[0], items[1], o.side!, { gap: o.gap, ...(o.al ? { align: o.al } : {}), ...pref });
    case 'inside': return R.inside(items[0], items[1], { inset: o.inset, ...pref });
    case 'centerIn': return R.centerIn(items[0] as never, items[1] as never, { axis: o.axis, ...pref });
    case 'aspect': return R.aspectRatio(items[0] as never, o.ratio!, pref);
    case 'span': return R.span(items[0], items.slice(1), { order: 'fixed', axis: o.axis === 'y' ? 'y' : 'x', inset: o.inset, ...pref });
    // The total is always required; a strength here only weighs the preference that the members stay equal.
    case 'distribute': {
      const d = o.dim === 'height' ? 'height' : 'width';
      return distribute(items.map((i) => i![d]), { total: o.total!, name, ...(pref.strength === 'required' ? {} : { strength: pref.strength }) });
    }
    // prefer() takes only a soft strength.
    case 'prefer': return prefer(equal(items[0]![o.dim === 'height' ? 'height' : 'width'], o.value!, { name }), { strength: pref.strength === 'required' ? 'medium' : pref.strength });
  }
}

const parseName = (name?: string): (Spec & { n: number }) | null => {
  if (!name) return null;
  try { const v = JSON.parse(name); return v && typeof v.n === 'number' && v.k ? v : null; } catch { return null; }
};

/** The rules, grouped back into what the visitor added, read straight from the layout. */
function records(L: Layout<string>): Record_[] {
  const by = new Map<number, Record_>();
  for (const r of L.rules) {
    const p = parseName(r.name);
    if (!p) continue;
    const { n, ...spec } = p;
    const rec = by.get(n) ?? { n, spec, ids: [], off: true };
    rec.ids.push(r.id);
    if (!r.disabled) rec.off = false;
    by.set(n, rec);
  }
  return [...by.values()].sort((a, b) => a.n - b.n);
}

function edgeOf(r: Rect, e: string): number {
  switch (e) {
    case 'left': return r.x;
    case 'right': return r.x + r.width;
    case 'top': return r.y;
    case 'bottom': return r.y + r.height;
    case 'centerX': return r.x + r.width / 2;
    default: return r.y + r.height / 2;
  }
}

/** SVG for the rules, drawn from the live values: dashed guides for alignment, gap brackets with the measured number, etc. */
function glyphs(rec: Record_, V: Record<string, Rect>): string {
  const { spec: s, n } = rec;
  const o = s.o;
  const cont: Rect = { x: 0, y: 0, width: W, height: H };
  const at = (name: string) => (name === 'container' ? cont : V[name]);
  const ms = s.m.map(at);
  if (ms.some((m) => !m)) return '';
  const g = (cls: string, body: string) => `<g class="g ${cls}" data-n="${n}">${body}</g>`;
  const line = (x1: number, y1: number, x2: number, y2: number) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  const text = (x: number, y: number, t: string) => `<text x="${x}" y="${y}" text-anchor="middle">${esc(t)}</text>`;
  switch (s.k) {
    case 'align': {
      const vertical = ['left', 'right', 'centerX'].includes(o.edge!);
      const e = edgeOf(ms[0], o.edge!);
      if (vertical) return g('align', line(e, Math.min(...ms.map((m) => m.y)) - 10, e, Math.max(...ms.map((m) => m.y + m.height)) + 10) + text(e, Math.min(...ms.map((m) => m.y)) - 14, o.edge!));
      return g('align', line(Math.min(...ms.map((m) => m.x)) - 10, e, Math.max(...ms.map((m) => m.x + m.width)) + 10, e) + text(Math.max(...ms.map((m) => m.x + m.width)) + 28, e + 4, o.edge!));
    }
    case 'matchSize': {
      let b = '';
      ms.forEach((m, i) => {
        const top = i === 0, yy = top ? m.y - 7 : m.y + m.height + 7;
        if (o.dim !== 'height') b += line(m.x, yy, m.x + m.width, yy) + line(m.x, yy - 4, m.x, yy + 4) + line(m.x + m.width, yy - 4, m.x + m.width, yy + 4) + text(m.x + m.width / 2, top ? yy - 4 : yy + 14, `= ${num(m.width)}`);
        if (o.dim !== 'width') b += line(m.x - 7, m.y, m.x - 7, m.y + m.height) + line(m.x - 11, m.y, m.x - 3, m.y) + line(m.x - 11, m.y + m.height, m.x - 3, m.y + m.height) + `<text x="${m.x - 12}" y="${m.y + m.height / 2}" text-anchor="end">= ${num(m.height)}</text>`;
      });
      return g('size', b);
    }
    case 'adjacent': {
      const [it, an] = ms;
      const side = o.side!;
      if (side === 'right' || side === 'left') {
        const x1 = side === 'right' ? an.x + an.width : it.x + it.width;
        const x2 = side === 'right' ? it.x : an.x;
        const lo = Math.max(an.y, it.y), hi = Math.min(an.y + an.height, it.y + it.height);
        const y = hi > lo ? (lo + hi) / 2 : an.y + an.height / 2;
        return g('gap', line(x1, y, x2, y) + line(x1, y - 5, x1, y + 5) + line(x2, y - 5, x2, y + 5) + text((x1 + x2) / 2, y - 7, num(x2 - x1)));
      }
      const y1 = side === 'below' ? an.y + an.height : it.y + it.height;
      const y2 = side === 'below' ? it.y : an.y;
      const lo = Math.max(an.x, it.x), hi = Math.min(an.x + an.width, it.x + it.width);
      const xx = hi > lo ? (lo + hi) / 2 : an.x + an.width / 2;
      return g('gap', line(xx, y1, xx, y2) + line(xx - 5, y1, xx + 5, y1) + line(xx - 5, y2, xx + 5, y2) + `<text x="${xx + 8}" y="${(y1 + y2) / 2 + 4}">${num(y2 - y1)}</text>`);
    }
    case 'inside': {
      const i = o.inset ?? 0;
      return g('inside', `<rect x="${i}" y="${i}" width="${W - 2 * i}" height="${H - 2 * i}" rx="6"/>` + text(W / 2, i + 14, `inset ${i}`));
    }
    case 'centerIn': {
      const it = ms[0];
      let b = '';
      if (o.axis !== 'y') b += line(W / 2, 0, W / 2, H);
      if (o.axis !== 'x') b += line(0, H / 2, W, H / 2);
      return g('center', b + `<circle cx="${it.x + it.width / 2}" cy="${it.y + it.height / 2}" r="4"/>`);
    }
    case 'aspect': {
      const it = ms[0];
      return g('aspect', line(it.x, it.y + it.height, it.x + it.width, it.y) + text(it.x + it.width / 2, it.y + it.height / 2 - 6, `${num(it.width)} × ${num(it.height)}`));
    }
    case 'distribute': {
      const d = o.dim === 'height' ? 'height' : 'width';
      return g('size', ms.map((m) => text(m.x + m.width / 2, m.y + m.height + 14, `${num(m[d])} of ${num(Number(o.total))}`)).join(''));
    }
    case 'prefer': {
      const [it] = ms;
      return g('size', text(it.x + it.width / 2, it.y + it.height + 14, `prefers ${o.dim === 'height' ? 'height' : 'width'} ${num(Number(o.value))}`));
    }
    case 'span': {
      const [fr, ...mem] = ms;
      const xs = o.axis !== 'y';
      const y = Math.max(...mem.map((m) => m.y + m.height)) + 12;
      const x = Math.max(...mem.map((m) => m.x + m.width)) + 12;
      return g('span', `<rect x="${fr.x}" y="${fr.y}" width="${fr.width}" height="${fr.height}" rx="4"/>` + (xs ? line(fr.x, y, fr.x + fr.width, y) + text(fr.x + fr.width / 2, y + 14, `span ${num(fr.width)}`) : line(x, fr.y, x, fr.y + fr.height) + `<text x="${x + 6}" y="${fr.y + fr.height / 2}">span ${num(fr.height)}</text>`));
    }
  }
}

function makeLayout(rects: Record<string, [number, number, number, number]>, specs: Spec[]): { L: Layout<string>; next: number } {
  const objects: Record<string, Rect> = {};
  for (const [k, v] of Object.entries(rects)) objects[k] = { x: v[0], y: v[1], width: v[2], height: v[3] };
  const L = createLayout<string>({ bounds: { width: W, height: H }, inset: 0, minSize: 24, objects });
  let n = 1;
  for (const sp of specs) {
    try {
      const res = L.add(build(L, sp, n));
      if (res.ok && sp.off) { const h = { ids: records(L).find((r) => r.n === n)!.ids }; L.disable(h); }
    } catch { /* a malformed link is skipped */ }
    n++;
  }
  L.clearHistory();
  return { L, next: n };
}

const strip = (s: Spec): Spec => { const { off, ...rest } = s; return off ? { ...rest, off } : rest; };

export default {
  id: 'constrain',
  title: 'Constraint Loom',
  pkg: '@johnhenry/constrain',
  hue: 200,
  blurb: 'Drag rectangles held together by Constrain recipes. Preview every edit with simulate(), explain impossible layouts, and undo anything.',
  docs: 'https://opensource.johnhenry.me/constrain/',

  mount(host: HTMLElement) {
    const defaults = { r: DEFAULT_SPECS.map(strip), o: DEFAULT_RECTS, tab: 'layout' } as Record<string, unknown>;
    const st = readState(defaults) as { r: Spec[]; o: Record<string, [number, number, number, number]>; tab: string };
    let tab: Tab = TABS.find((x) => x === st.tab) ?? 'layout';
    const rectsIn = Object.fromEntries(NAMES.map((nm) => [nm, (Array.isArray(st.o?.[nm]) && st.o[nm].length === 4 && st.o[nm].every(Number.isFinite) ? st.o[nm] : DEFAULT_RECTS[nm]) as [number, number, number, number]]));
    let boot = makeLayout(rectsIn, Array.isArray(st.r) ? st.r : DEFAULT_SPECS);
    let L = boot.L;
    let nextN = boot.next;
    let disposed = false;
    let live: AnyResult | null = null;          // last simulate()
    let liveSrc = '';
    let committed: AnyResult | null = null;     // last commit
    let committedSrc = '';
    let preview: Record<string, Rect> | null = null; // what simulate() says a drag would become
    let ghost: { name: string; rect: Rect } | null = null;
    let pending: Pending | null = null;
    let hot = 0;
    let why: string[] = [];                      // explain() for what the last commit adjusted
    let lastSnapshot = L.snapshot;
    let lastDiff = 'No change yet.';
    let recorder = recordEdits(L);
    let sync: ReturnType<typeof startMirror> | null = null;

    /** A read-only replica of the layout: the host sends over one BroadcastChannel object, the follower listens on another. */
    function startMirror() {
      const name = `orrery-constrain-${Math.random().toString(36).slice(2)}`;
      const out = new BroadcastChannel(name), inn = new BroadcastChannel(name);
      const hostSide = hostSync(L, { transport: fromPort(out) });
      const view = joinSync({ transport: fromPort(inn) });
      view.subscribe((state, change) => {
        if (disposed || !state) return;
        const V = readValues(state) as Record<string, Rect>;
        $('.cl-mirror-svg').innerHTML = NAMES.map((nm) => `<rect x="${V[nm].x}" y="${V[nm].y}" width="${V[nm].width}" height="${V[nm].height}" rx="6" style="--oh:${HUES[nm]}"/>`).join('');
        $('.cl-mirror-note').textContent = `follower: ${change.kind}, seq ${change.seq}`;
      });
      return { stop() { view.close(); hostSide.close(); out.close(); inn.close(); } };
    }

    const root = document.createElement('div');
    root.className = 'pg-constrain';
    const objOpts = (extra = '') => NAMES.map((nm) => `<option value="${nm}">${nm}</option>`).join('') + extra;
    root.innerHTML = `
      <div class="cl-tabs" role="group" aria-label="Constraint Loom views">
        <button class="btn" data-tab="layout">Layout</button>
        <button class="btn" data-tab="converter">Converter</button>
        <button class="btn" data-tab="palette">Palette</button>
        <button class="btn" data-tab="nonlinear">Nonlinear</button>
      </div>
      <div class="cl-pane" data-pane="converter" hidden></div>
      <div class="cl-pane" data-pane="palette" hidden></div>
      <div class="cl-pane" data-pane="nonlinear" hidden></div>
      <div class="cl-pane" data-pane="layout">
      <div class="panel cl-intro">
        <p>Four rectangles, a handful of <b>recipes</b>. Drag a rectangle or its corner handle (or focus one and use the arrow keys, <kbd>Alt</kbd> to resize).
        While you drag, <code>layout.simulate()</code> shows what a commit <i>would</i> do, without storing anything; letting go commits it as one named undo step.
        Add a rule and watch its edges and gaps appear. Ask for something impossible and Constrain explains the conflict.</p>
      </div>
      <div class="cl-main">
        <div class="panel cl-stagewrap">
          <div class="cl-bar">
            <button class="btn" data-act="undo" title="layout.undo()">Undo</button>
            <button class="btn" data-act="redo" title="layout.redo()">Redo</button>
            <span class="stat cl-undolabel"></span>
            <span class="cl-sp"></span>
            <button class="btn" data-act="reset">Reset</button>
            <button class="btn" data-act="copy">Copy link</button>
          </div>
          <svg class="cl-stage" viewBox="0 0 ${W} ${H}" role="group" aria-label="Layout with four draggable rectangles">
            <rect class="cl-bounds" x="0" y="0" width="${W}" height="${H}" rx="10"/>
            <g class="cl-glyphs"></g>
            <g class="cl-ghost"></g>
            <g class="cl-objs"></g>
          </svg>
          <div class="cl-live" aria-live="polite"></div>
          <div class="cl-why" aria-live="polite"></div>
          <div class="cl-values"></div>
        </div>
        <div class="cl-side">
          <div class="panel cl-palette">
            <strong>Recipe palette</strong>
            <div class="cl-form">
              <label class="field"><span>recipe</span><select data-f="k">
                <option value="align">align</option><option value="matchSize">matchSize</option><option value="adjacent" selected>adjacent</option>
                <option value="inside">inside</option><option value="centerIn">centerIn</option><option value="aspect">aspectRatio</option><option value="span">span</option><option value="distribute">distribute</option><option value="prefer">prefer</option></select></label>
              <label class="field"><span>strength</span><select data-f="st"><option>required</option><option>strong</option><option>medium</option><option>weak</option></select></label>
              <label class="field" data-r="adjacent inside centerIn aspect span prefer"><span data-f-label="item">item</span><select data-f="item">${objOpts()}</select></label>
              <label class="field" data-r="adjacent"><span>anchor</span><select data-f="anchor">${objOpts()}</select></label>
              <fieldset class="field cl-members" data-r="align matchSize span distribute"><legend data-f-label="members">members</legend>${NAMES.map((nm) => `<label><input type="checkbox" data-f="mem" value="${nm}"> ${nm}</label>`).join('')}</fieldset>
              <label class="field" data-r="align"><span>edge</span><select data-f="edge"><option>left</option><option>right</option><option>top</option><option>bottom</option><option>centerX</option><option>centerY</option></select></label>
              <label class="field" data-r="matchSize"><span>dimension</span><select data-f="dim"><option>width</option><option>height</option><option>both</option></select></label>
              <label class="field" data-r="adjacent"><span>side</span><select data-f="side"><option>right</option><option>left</option><option>above</option><option selected>below</option></select></label>
              <label class="field" data-r="adjacent"><span>gap</span><input type="number" data-f="gap" value="24" step="4"></label>
              <label class="field" data-r="adjacent"><span>cross-axis align</span><select data-f="al"><option value="start">start</option><option value="center">center</option><option value="end">end</option><option value="">none</option></select></label>
              <label class="field" data-r="inside span"><span>inset</span><input type="number" data-f="inset" value="12" min="0" step="2"></label>
              <label class="field" data-r="centerIn"><span>axis</span><select data-f="axisc"><option>both</option><option>x</option><option>y</option></select></label>
              <label class="field" data-r="span"><span>axis</span><select data-f="axiss"><option>x</option><option>y</option></select></label>
              <label class="field" data-r="aspect"><span>ratio (width / height)</span><input type="number" data-f="ratio" value="1.5" min="0.2" max="6" step="0.1"></label>
              <label class="field" data-r="distribute prefer"><span>dimension</span><select data-f="size"><option>width</option><option>height</option></select></label>
              <label class="field" data-r="distribute"><span>total</span><input type="number" data-f="total" value="480" min="48" step="10"></label>
              <label class="field" data-r="prefer"><span>preferred value</span><input type="number" data-f="value" value="160" min="24" step="10"></label>
            </div>
            <div class="cl-preview" aria-live="polite"></div>
            <div class="cl-actions">
              <button class="btn primary" data-act="add">Add rule</button>
              <button class="btn" data-act="clash" title="Adds a rule that contradicts an existing one">Try an impossible rule</button>
            </div>
          </div>
          <div class="panel cl-rules"><strong>Rules</strong><ul class="cl-rulelist"></ul></div>
        </div>
      </div>
      <div class="cl-lower">
        <div class="panel cl-contract">
          <strong>The shared result contract</strong>
          <p class="hint">Every mutation answers <code>{ ok, outcome, reason, category }</code>, the same shape Window Algebra and ecmanim use
          (<a href="https://opensource.johnhenry.me/constrain/shared-contract/" target="_blank" rel="noopener">the contract</a>).</p>
          <div class="cl-res" data-which="live"></div>
          <div class="cl-res" data-which="committed"></div>
        </div>
        <div class="panel cl-conflict"></div>
        <div class="panel cl-history"><strong>History</strong><ol class="cl-steps"></ol></div>
      </div>
      <div class="cl-lower">
        <div class="panel cl-snapshot">
          <strong>State as JSON</strong>
          <p class="hint"><code>layout.snapshot</code>, and <code>diffSnapshots()</code> of the last change.</p>
          <details><summary>snapshot</summary><pre class="cl-json" data-json="snapshot"></pre></details>
          <details><summary>last diff</summary><pre class="cl-json" data-json="diff"></pre></details>
        </div>
        <div class="panel cl-recording">
          <strong>Recording</strong>
          <p class="hint"><code>recordEdits()</code> logs each accepted change; <code>replay()</code> runs the log again without touching the layout.</p>
          <label class="field"><span class="cl-replay-label"></span><input type="range" data-replay min="0" max="0" value="0"></label>
          <div class="cl-actions">
            <button class="btn" data-act="export">Export recording</button>
            <button class="btn" data-act="report">Copy bug report</button>
          </div>
          <p class="hint cl-export-note" aria-live="polite"></p>
          <textarea class="cl-export" readonly rows="6" aria-label="Exported JSON" hidden></textarea>
        </div>
        <div class="panel cl-mirror">
          <strong>Read-only mirror</strong>
          <p class="hint"><code>hostSync()</code> and <code>joinSync()</code> over a <code>BroadcastChannel</code>. The mirror changes when a change is committed, not during a drag.</p>
          <svg class="cl-mirror-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Mirror of the layout"></svg>
          <span class="hint cl-mirror-note"></span>
        </div>
      </div>
      </div>`;
    host.appendChild(root);

    const $ = <T extends Element = HTMLElement>(sel: string) => root.querySelector(sel) as T;
    const svg = $<SVGSVGElement>('.cl-stage');
    const gGlyphs = $<SVGGElement>('.cl-glyphs');
    const gGhost = $<SVGGElement>('.cl-ghost');
    const gObjs = $<SVGGElement>('.cl-objs');

    // ---- persistent object nodes (so a drag keeps its pointer capture) ----
    const nodes: Record<string, { g: SVGGElement; rect: SVGRectElement; label: SVGTextElement; dims: SVGTextElement; h: SVGRectElement }> = {};
    for (const nm of NAMES) {
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('class', 'cl-obj');
      g.setAttribute('data-name', nm);
      g.setAttribute('tabindex', '0');
      g.setAttribute('role', 'button');
      g.style.setProperty('--oh', String(HUES[nm]));
      g.innerHTML = `<rect class="cl-box"/><text class="cl-name"></text><text class="cl-dims"></text><rect class="cl-handle" width="14" height="14" rx="3"/>`;
      gObjs.appendChild(g);
      nodes[nm] = { g, rect: g.querySelector('.cl-box')!, label: g.querySelector('.cl-name')!, dims: g.querySelector('.cl-dims')!, h: g.querySelector('.cl-handle')! };
    }

    const cur = () => L.values as Record<string, Rect>;
    const shown = () => preview ?? cur();

    function paintObjects() {
      const V = shown();
      for (const nm of NAMES) {
        const r = V[nm];
        const n = nodes[nm];
        if (!r) continue;
        n.rect.setAttribute('x', String(r.x)); n.rect.setAttribute('y', String(r.y));
        n.rect.setAttribute('width', String(r.width)); n.rect.setAttribute('height', String(r.height));
        n.label.setAttribute('x', String(r.x + 10)); n.label.setAttribute('y', String(r.y + 20));
        n.label.textContent = nm;
        n.dims.setAttribute('x', String(r.x + 10)); n.dims.setAttribute('y', String(r.y + r.height - 9));
        n.dims.textContent = `${num(r.x)}, ${num(r.y)} · ${num(r.width)} × ${num(r.height)}`;
        n.h.setAttribute('x', String(r.x + r.width - 16)); n.h.setAttribute('y', String(r.y + r.height - 16));
        n.g.setAttribute('aria-label', `${nm}: x ${num(r.x)}, y ${num(r.y)}, ${num(r.width)} by ${num(r.height)}. Arrow keys move, Alt plus arrows resize.`);
      }
      gGhost.innerHTML = ghost ? `<rect x="${ghost.rect.x}" y="${ghost.rect.y}" width="${ghost.rect.width}" height="${ghost.rect.height}" rx="6" style="--oh:${HUES[ghost.name]}"/>` : '';
    }
    function paintGlyphs() {
      const V = shown();
      gGlyphs.innerHTML = records(L).filter((r) => !r.off).map((r) => glyphs(r, V)).join('');
      markHot();
    }
    function markHot() {
      gGlyphs.querySelectorAll('.g').forEach((el) => el.classList.toggle('hot', hot !== 0 && el.getAttribute('data-n') === String(hot)));
    }

    // ---- result contract cards ----
    function resCard(which: 'live' | 'committed') {
      const res = which === 'live' ? live : committed;
      const src = which === 'live' ? liveSrc : committedSrc;
      const box = root.querySelector(`.cl-res[data-which="${which}"]`)!;
      const title = which === 'live' ? 'simulate() · nothing stored' : 'committed · one undo step';
      if (!res) { box.innerHTML = `<div class="cl-res-head"><b>${title}</b><span class="hint">nothing yet</span></div>`; return; }
      const edits = (res.edits ?? []).filter((e) => e.path).map((e) => `<tr><td>${esc(e.path)}</td><td>${num(e.requested)}</td><td class="${Math.abs(e.requested - e.accepted) > 1e-6 ? 'moved' : ''}">${num(e.accepted)}</td></tr>`).join('');
      box.innerHTML = `
        <div class="cl-res-head"><b>${title}</b><span class="hint">${esc(src)}</span></div>
        <dl class="cl-dl">
          <dt>ok</dt><dd data-field="ok" class="${res.ok ? 'good' : 'bad'}">${res.ok}</dd>
          <dt>outcome</dt><dd data-field="outcome" class="o-${esc(res.outcome)}">${esc(res.outcome)}</dd>
          ${res.reason ? `<dt>reason</dt><dd data-field="reason">${esc(res.reason)}</dd>` : ''}
          ${res.category ? `<dt>category</dt><dd data-field="category" class="cat-${esc(res.category)}">${esc(res.category)}</dd>` : ''}
          ${res.message ? `<dt>message</dt><dd>${esc(res.message)}</dd>` : ''}
        </dl>
        ${edits ? `<table class="cl-edits"><thead><tr><th>path</th><th>requested</th><th>accepted</th></tr></thead><tbody>${edits}</tbody></table>` : ''}`;
    }

    // ---- readouts ----
    function paintValues() {
      const V = cur();
      $('.cl-values').innerHTML = NAMES.map((nm) => `<span class="stat">${nm} <b>${num(V[nm].x)}, ${num(V[nm].y)}</b> ${num(V[nm].width)}×${num(V[nm].height)}</span>`).join('')
        + `<span class="stat">caption.top − photo.bottom <b>${num(L.value(L.refs.caption.top.minus(L.refs.photo.bottom)))}</b></span>`;
    }
    function paintLive() {
      const el = $('.cl-live');
      if (!live) { el.innerHTML = '<span class="hint">Drag anything: simulate() previews the commit live.</span>'; return; }
      el.innerHTML = `<span class="cl-badge o-${esc(live.outcome)}">${esc(live.outcome)}</span> <span class="hint">${esc(liveSrc)}</span>`;
    }

    function paintWhy() {
      $('.cl-why').innerHTML = why.length ? `<b>Why was it limited?</b> ${why.map((w) => `<span>${esc(w)}</span>`).join('')}` : '';
    }
    function explainAdjusted(res: AnyResult): string[] {
      if (!res.ok || res.outcome !== 'adjusted') return [];
      return (res.edits ?? []).filter((e) => e.path && Math.abs(e.requested - e.accepted) > 1e-6).map((e) => {
        const x = L.explain(e.path as never);
        const by = x.limits.map((l) => {
          if (l.kind !== 'rule') return `${l.kind} ${JSON.stringify((l as { value?: unknown }).value ?? '')}`;
          const pn = parseName(l.name);
          return pn ? describe(pn) : l.id;
        });
        return `${e.path}: asked ${num(e.requested)}, got ${num(e.accepted)}.${by.length ? ` explain() names: ${by.join('; ')}.` : ' explain() names no single rule.'}`;
      });
    }
    function paintSnapshot() {
      const snapshot = L.snapshot;
      const d = diffSnapshots(lastSnapshot, snapshot);
      if (d.ok && !d.diff.empty) lastDiff = JSON.stringify(d.diff, null, 1);
      lastSnapshot = snapshot;
      $('[data-json="snapshot"]').textContent = JSON.stringify(snapshot, null, 1);
      $('[data-json="diff"]').textContent = lastDiff;
    }
    function paintRecording() {
      const slider = $<HTMLInputElement>('[data-replay]');
      slider.max = String(recorder.size); // max first, or the value is clamped to the old one
      slider.value = slider.max;
      $('.cl-replay-label').textContent = `${recorder.size} entr${recorder.size === 1 ? 'y' : 'ies'} · drag to replay`;
      $('.cl-export-note').textContent = '';
      $<HTMLTextAreaElement>('.cl-export').hidden = true;
    }
    function showReplay(to: number) {
      const log = recorder.export();
      const played = replay(log, { to });
      if (!played.ok) { $('.cl-export-note').textContent = `replay: ${played.message}`; return; }
      preview = to === log.entries.length ? null : played.values as unknown as Record<string, Rect>;
      paintObjects(); paintGlyphs();
      $('.cl-replay-label').textContent = preview ? `showing entry ${to} of ${log.entries.length}; the layout itself is unchanged` : `${log.entries.length} entries · drag to replay`;
    }
    function exportJson(what: 'export' | 'report') {
      let data: unknown = recorder.export();
      let note = 'recording';
      if (what === 'report') {
        const made = createBugReport(data, { title: 'Constraint Loom' });
        if (!made.ok) { $('.cl-export-note').textContent = made.message; return; }
        const checked = verifyBugReport(made.report);
        data = made.report;
        note = `bug report (verifyBugReport: ${checked.ok ? (checked.matches ? 'matches' : 'differs') : checked.message})`;
      }
      const box = $<HTMLTextAreaElement>('.cl-export');
      box.value = JSON.stringify(data);
      box.hidden = false;
      const say = (s: string) => { if (!disposed) $('.cl-export-note').textContent = `${note}: ${s}`; };
      say('shown below');
      navigator.clipboard?.writeText(box.value).then(() => say('copied, and shown below'), () => {});
    }

    // ---- rules list ----
    function paintRules() {
      const recs = records(L);
      $('.cl-rulelist').innerHTML = recs.length ? recs.map((r) => `
        <li data-n="${r.n}" class="${r.off ? 'off' : ''}">
          <label class="cl-sw" title="${r.off ? 'enable' : 'disable'} (layout.toggle)"><input type="checkbox" data-act="toggle" data-n="${r.n}" ${r.off ? '' : 'checked'}><span class="sr">enabled</span></label>
          <span class="cl-rl"><code>${esc(KIND_LABEL[r.spec.k])}</code> ${esc(describe(r.spec))}${r.spec.st !== 'required' ? ` <span class="chip">${esc(r.spec.st)}</span>` : ''}</span>
          <button class="cl-x" data-act="remove" data-n="${r.n}" aria-label="remove rule" title="layout.remove()">×</button>
        </li>`).join('') : '<li class="hint">No rules. Everything moves freely.</li>';
      for (const li of root.querySelectorAll<HTMLElement>('.cl-rulelist li[data-n]')) {
        li.onmouseenter = () => { hot = Number(li.dataset.n); markHot(); };
        li.onmouseleave = () => { hot = 0; markHot(); };
      }
    }

    function paintHistory() {
      const h = L.history;
      const steps = h.undo.map((s) => `<li>${esc(s.label ?? s.kind)}${s.rules.length ? ` <span class="hint">+${s.rules.length} rule${s.rules.length > 1 ? 's' : ''}</span>` : ''}</li>`).join('');
      const redo = h.redo.length ? `<li class="hint">${h.redo.length} step${h.redo.length > 1 ? 's' : ''} to redo (next: ${esc(h.redo[0].label ?? h.redo[0].kind)})</li>` : '';
      $('.cl-steps').innerHTML = (redo + steps) || '<li class="hint">No steps yet.</li>';
      ($('[data-act="undo"]') as HTMLButtonElement).disabled = !L.canUndo;
      ($('[data-act="redo"]') as HTMLButtonElement).disabled = !L.canRedo;
      $('.cl-undolabel').innerHTML = L.undoLabel ? `undo: <b>${esc(L.undoLabel)}</b>` : '';
    }

    // ---- conflict + repairs ----
    function paintConflict() {
      const box = $('.cl-conflict');
      if (!pending) { box.innerHTML = `<strong>Conflicts &amp; repairs</strong><p class="hint">Add a rule that cannot hold (try <i>Try an impossible rule</i>). Constrain refuses it, changes nothing, and <code>explainConflict()</code> names the smallest set of required rules that fight.</p>`; return; }
      const p = pending;
      const bounds = (p.conflict?.bounds ?? []).map((b) => `<li>built-in limit: <code>${esc(JSON.stringify(b))}</code></li>`).join('');
      box.innerHTML = `
        <strong>Conflicts &amp; repairs</strong>
        <div class="cl-bad"><b>Rejected:</b> ${esc(describe(p.spec))} <span class="hint">(reason <code>${esc(p.res.reason ?? '')}</code>, category <code>${esc(p.res.category ?? '')}</code>; nothing changed)</span></div>
        <p class="hint">${p.conflict ? `explainConflict(): these required rules cannot all hold${p.conflict.minimal ? ' (an irreducible set)' : ''}:` : 'No affine explanation is available for this rejection.'}</p>
        <ul class="cl-confl">${(p.conflict?.rules ?? []).map((cr) => { const pn = parseName(cr.name); return `<li data-n="${pn?.n ?? ''}">${pn ? esc(describe(pn)) : esc(cr.type)}${pn && pn.n === p.n ? ' <span class="chip">the new rule</span>' : ''}</li>`; }).join('')}${bounds}</ul>
        <strong class="cl-sub">Repairs <span class="hint">each one was simulated first</span></strong>
        <ul class="cl-repairs">${p.repairs.length ? p.repairs.map((rp, i) => `<li><button class="btn" data-act="repair" data-i="${i}" ${rp.ok ? '' : 'disabled'}>${esc(rp.label)}</button> <span class="hint">${esc(rp.hint)}${rp.ok ? ` · simulate: ${esc(rp.outcome)}` : ''}</span></li>`).join('') : '<li class="hint">No single rule to drop resolves it.</li>'}</ul>
        <button class="btn" data-act="dismiss">Drop the new rule</button>`;
      box.querySelectorAll<HTMLElement>('[data-act="repair"]').forEach((b) => {
        const rp = p.repairs[Number(b.dataset.i)];
        b.onmouseenter = () => { if (rp.values) { preview = rp.values; paintObjects(); paintGlyphs(); } };
        b.onmouseleave = () => { preview = null; paintObjects(); paintGlyphs(); };
      });
    }

    // ---- form ----
    const F = (name: string) => root.querySelector(`[data-f="${name}"]`) as HTMLInputElement & HTMLSelectElement;
    function showFields() {
      const k = F('k').value;
      root.querySelectorAll<HTMLElement>('.cl-form [data-r]').forEach((el) => { el.hidden = !el.dataset.r!.split(' ').includes(k); });
      const lab = root.querySelector('[data-f-label="item"]');
      if (lab) lab.textContent = k === 'span' ? 'frame (sized to span)' : 'item';
    }
    function formSpec(): Spec {
      const k = F('k').value as Kind;
      const item = F('item').value;
      const mem = [...root.querySelectorAll<HTMLInputElement>('[data-f="mem"]')].filter((c) => c.checked).map((c) => c.value);
      const o: Opts = {};
      let m: string[] = [];
      switch (k) {
        case 'align': m = mem; o.edge = F('edge').value as R.AlignEdge; break;
        case 'matchSize': m = mem; o.dim = F('dim').value as Opts['dim']; break;
        case 'adjacent': m = [item, F('anchor').value]; o.side = F('side').value as R.AdjacentSide; o.gap = Number(F('gap').value) || 0; o.al = F('al').value as R.CrossAlign | ''; break;
        case 'inside': m = [item, 'container']; o.inset = Math.max(0, Number(F('inset').value) || 0); break;
        case 'centerIn': m = [item, 'container']; o.axis = F('axisc').value as Opts['axis']; break;
        case 'aspect': m = [item]; o.ratio = Number(F('ratio').value) || 1; break;
        case 'span': {
          o.axis = F('axiss').value as 'x' | 'y'; o.inset = Math.max(0, Number(F('inset').value) || 0);
          // order: 'fixed' wants the members listed in their current order along the axis
          const at = o.axis, V = cur();
          m = [item, ...mem.filter((x) => x !== item).sort((a, b) => V[a][at] - V[b][at])];
          break;
        }
        case 'distribute': m = mem; o.dim = F('size').value as Opts['dim']; o.total = Number(F('total').value) || 0; break;
        case 'prefer': m = [item]; o.dim = F('size').value as Opts['dim']; o.value = Number(F('value').value) || 0; break;
      }
      let strength = F('st').value as Strength;
      if (k === 'prefer' && strength === 'required') strength = 'medium';
      return { k, m, st: strength, o };
    }
    /** span needs 2 or more members besides its frame: tick the last two others if fewer are ticked. */
    function seedSpan() {
      const boxes = [...root.querySelectorAll<HTMLInputElement>('[data-f="mem"]')];
      const others = boxes.filter((c) => c.value !== F('item').value);
      if (others.filter((c) => c.checked).length >= 2) return;
      const pick = others.slice(-2);
      boxes.forEach((c) => { c.checked = pick.includes(c); });
    }
    function trySpec(spec: Spec): { err?: string } {
      try { build(L, spec, nextN); return {}; } catch (e) { return { err: (e as Error).message }; }
    }
    function paintPreview() {
      const spec = formSpec();
      const t = trySpec(spec);
      const el = $('.cl-preview');
      if (t.err) { el.innerHTML = `<span class="cl-badge o-rejected">invalid</span> <span class="hint">${esc(t.err)}</span>`; return; }
      const res = L.simulate((m) => m.add(build(m as Layout<string>, spec, nextN))) as AnyResult;
      let diff = '';
      if (res.ok && res.values) {
        const before = cur();
        const moved = NAMES.filter((nm) => ['x', 'y', 'width', 'height'].some((k) => Math.abs((res.values![nm] as never)[k] - (before[nm] as never)[k]) > 0.01));
        diff = moved.length ? ` · would move ${moved.join(', ')}` : ' · nothing moves';
      }
      el.innerHTML = `<span class="cl-badge o-${esc(res.outcome)}">${esc(res.ok ? 'simulate: ' + res.outcome : 'simulate: rejected')}</span> <span class="hint">${res.ok ? esc(diff.slice(3)) : esc(`${res.reason} (${res.category})`)}</span>`;
    }

    // ---- persistence ----
    function persist() {
      const V = cur();
      const o = Object.fromEntries(NAMES.map((nm) => [nm, [V[nm].x, V[nm].y, V[nm].width, V[nm].height].map((v) => Math.round(v * 100) / 100)]));
      const r = records(L).map((x) => strip({ ...x.spec, ...(x.off ? { off: 1 as const } : {}) }));
      writeState({ r, o, tab }, defaults);
    }

    function paintAll() {
      if (disposed) return;
      paintObjects(); paintGlyphs(); paintValues(); paintRules(); paintHistory(); paintConflict();
      resCard('live'); resCard('committed'); paintLive(); paintWhy(); paintPreview();
      paintSnapshot(); paintRecording();
      persist();
    }

    // ---- commits ----
    function commit(res: AnyResult, src: string) {
      committed = res; committedSrc = src;
      why = explainAdjusted(res);
      preview = null; ghost = null;
    }
    function addSpec(spec: Spec) {
      const n = nextN++;
      let res: AnyResult;
      try {
        res = L.transaction((m) => m.add(build(m as Layout<string>, spec, n)), { name: `Add ${describe(spec)}`, diagnose: true }) as AnyResult;
      } catch (e) {
        res = { ok: false, outcome: 'rejected', reason: 'invalid-input', category: 'invalid', message: (e as Error).message };
      }
      commit(res, `add ${KIND_LABEL[spec.k]}`);
      if (res.ok) { pending = null; }
      else {
        const conflict = res.conflict ?? null;
        const recs = records(L);
        const repairs: Repair[] = [];
        const seen = new Set<number>();
        for (const cr of conflict?.rules ?? []) {
          const pn = parseName(cr.name);
          if (!pn || pn.n === n || seen.has(pn.n)) continue;
          seen.add(pn.n);
          const rec = recs.find((r) => r.n === pn.n);
          if (!rec) continue;
          const h = { ids: rec.ids };
          const tryIt = (fn: (m: Layout<string>) => unknown) => L.simulate((m) => fn(m as Layout<string>)) as AnyResult;
          const dis = (m: Layout<string>) => { const d = m.disable(h) as AnyResult; if (!d.ok) return d; return m.add(build(m, spec, n)); };
          const rep = (m: Layout<string>) => { const d = m.remove(h) as AnyResult; if (!d.ok) return d; return m.add(build(m, spec, n)); };
          const a = tryIt(dis);
          repairs.push({ label: `Disable "${describe(rec.spec)}"`, hint: 'keep it in the list, switched off, then add the new rule', ok: a.ok, outcome: a.outcome, values: a.values, apply: dis });
          const b = tryIt(rep);
          repairs.push({ label: `Replace "${describe(rec.spec)}"`, hint: 'remove it for good and add the new rule', ok: b.ok, outcome: b.outcome, values: b.values, apply: rep });
        }
        pending = { spec, n, res, conflict, repairs };
      }
      paintAll();
    }

    // ---- events ----
    function clash() {
      const recs = records(L).filter((r) => !r.off);
      const a = recs.find((r) => r.spec.k === 'aspect');
      const ad = recs.find((r) => r.spec.k === 'adjacent');
      let spec: Spec;
      if (a) spec = { k: 'aspect', m: [a.spec.m[0]], st: 'required', o: { ratio: Math.abs((a.spec.o.ratio ?? 1) - 1) < 0.01 ? 2 : 1 } };
      else if (ad) spec = { ...ad.spec, o: { ...ad.spec.o, gap: (ad.spec.o.gap ?? 0) + 40 } };
      else spec = { k: 'inside', m: ['note', 'container'], st: 'required', o: { inset: 300 } };
      addSpec(spec);
    }

    root.addEventListener('click', (ev) => {
      const t = (ev.target as HTMLElement).closest<HTMLElement>('[data-act]');
      if (!t || t.tagName === 'INPUT') return;
      const act = t.dataset.act;
      if (act === 'undo') { const r = L.undo() as AnyResult; commit(r, 'undo'); pending = null; paintAll(); }
      else if (act === 'redo') { const r = L.redo() as AnyResult; commit(r, 'redo'); pending = null; paintAll(); }
      else if (act === 'reset') {
        boot = makeLayout(DEFAULT_RECTS, DEFAULT_SPECS); L = boot.L; nextN = boot.next;
        live = null; committed = null; pending = null; preview = null; ghost = null; why = [];
        recorder.stop(); recorder = recordEdits(L);
        sync?.stop(); sync = startMirror();
        lastDiff = 'No change yet.'; lastSnapshot = L.snapshot;
        paintAll();
      } else if (act === 'copy') { void copyLink().then(() => { t.textContent = 'Copied'; setTimeout(() => { if (!disposed) t.textContent = 'Copy link'; }, 1200); }); }
      else if (act === 'add') addSpec(formSpec());
      else if (act === 'clash') clash();
      else if (act === 'dismiss') { pending = null; paintAll(); }
      else if (act === 'export' || act === 'report') exportJson(act);
      else if (act === 'remove') {
        const rec = records(L).find((r) => r.n === Number(t.dataset.n));
        if (rec) { commit(L.transaction((m) => m.remove({ ids: rec.ids }), { name: `Remove ${describe(rec.spec)}` }) as AnyResult, 'remove'); paintAll(); }
      } else if (act === 'repair') {
        const rp = pending?.repairs[Number(t.dataset.i)];
        if (rp && pending) {
          const res = L.transaction((m) => rp.apply(m as Layout<string>), { name: `Repair: ${rp.label}` }) as AnyResult;
          commit(res, 'repair'); if (res.ok) pending = null; paintAll();
        }
      }
    });
    root.addEventListener('change', (ev) => {
      const t = ev.target as HTMLInputElement;
      if (t.dataset.act === 'toggle') {
        const rec = records(L).find((r) => r.n === Number(t.dataset.n));
        if (rec) { commit(L.transaction((m) => m.toggle({ ids: rec.ids }), { name: `${rec.off ? 'Enable' : 'Disable'} ${describe(rec.spec)}` }) as AnyResult, 'toggle'); paintAll(); }
      } else if (t.closest('.cl-form')) {
        if (t.dataset.f === 'k' && t.value === 'span') seedSpan();
        showFields(); paintPreview();
      }
    });
    root.querySelector('.cl-form')!.addEventListener('input', () => paintPreview());

    root.querySelector('[data-replay]')!.addEventListener('input', (e) => showReplay(Number((e.target as HTMLInputElement).value)));

    const mounted = new Set<Tab>(['layout']);
    const MOUNT = { converter: mountConverter, palette: mountPalette, nonlinear: mountNonlinear };
    function showTab(next: Tab) {
      tab = next;
      for (const pane of root.querySelectorAll<HTMLElement>('[data-pane]')) pane.hidden = pane.dataset.pane !== tab;
      for (const b of root.querySelectorAll<HTMLElement>('[data-tab]')) { b.classList.toggle('primary', b.dataset.tab === tab); b.setAttribute('aria-pressed', String(b.dataset.tab === tab)); }
      if (tab !== 'layout' && !mounted.has(tab)) { mounted.add(tab); MOUNT[tab](root.querySelector<HTMLElement>(`[data-pane="${tab}"]`)!); }
      persist();
    }
    root.querySelector('.cl-tabs')!.addEventListener('click', (e) => {
      const next = TABS.find((x) => x === (e.target as HTMLElement).dataset.tab);
      if (next) showTab(next);
    });

    // dragging
    type Drag = { name: string; mode: 'move' | 'resize'; sx: number; sy: number; start: Rect; id: number };
    let drag: Drag | null = null;
    const scale = () => svg.getBoundingClientRect().width / W || 1;
    function requested(d: Drag, e: { clientX: number; clientY: number }): Partial<Rect> {
      const k = scale();
      const dx = (e.clientX - d.sx) / k, dy = (e.clientY - d.sy) / k;
      if (d.mode === 'move') return { x: Math.min(Math.max(0, d.start.x + dx), W - d.start.width), y: Math.min(Math.max(0, d.start.y + dy), H - d.start.height) };
      return { width: Math.min(Math.max(24, d.start.width + dx), W - d.start.x), height: Math.min(Math.max(24, d.start.height + dy), H - d.start.y) };
    }
    const intentFor = (patch: Partial<Rect>) => (patch.x !== undefined ? { preserve: ['width', 'height'] as ('width' | 'height')[] } : undefined);
    gObjs.addEventListener('pointerdown', (e) => {
      const g = (e.target as Element).closest<SVGGElement>('.cl-obj');
      if (!g || drag) return;
      const name = g.dataset.name!;
      drag = { name, mode: (e.target as Element).classList.contains('cl-handle') ? 'resize' : 'move', sx: e.clientX, sy: e.clientY, start: { ...cur()[name] }, id: e.pointerId };
      try { g.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
      g.classList.add('drag');
      e.preventDefault();
    });
    gObjs.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const patch = requested(drag, e);
      const intent = intentFor(patch);
      const name = drag.name;
      const res = L.simulate((m) => m.edit(name, patch, intent)) as AnyResult;
      live = res; liveSrc = `${drag.mode} ${name} → ${Object.entries(patch).map(([k, v]) => `${k} ${num(v as number)}`).join(', ')}`;
      preview = res.ok ? res.values! : null;
      ghost = { name, rect: { ...drag.start, ...patch } as Rect };
      paintObjects(); paintGlyphs(); resCard('live'); paintLive();
    });
    const end = (e: PointerEvent, cancel = false) => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag; drag = null;
      nodes[d.name].g.classList.remove('drag');
      if (cancel) { preview = null; ghost = null; paintAll(); return; }
      const patch = requested(d, e);
      const moved = Object.entries(patch).some(([k, v]) => Math.abs((v as number) - (d.start as never)[k]) > 0.5);
      if (!moved) { preview = null; ghost = null; paintAll(); return; }
      const res = L.transaction((m) => m.edit(d.name, patch, intentFor(patch)), { name: `${d.mode === 'move' ? 'Move' : 'Resize'} ${d.name}` }) as AnyResult;
      commit(res, `${d.mode} ${d.name}`);
      paintAll();
    };
    gObjs.addEventListener('pointerup', (e) => end(e));
    gObjs.addEventListener('pointercancel', (e) => end(e, true));
    gObjs.addEventListener('keydown', (e) => {
      const g = (e.target as Element).closest<SVGGElement>('.cl-obj');
      if (!g) return;
      const step = e.shiftKey ? 1 : 8;
      const d: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      const v = d[e.key];
      if (!v) return;
      e.preventDefault();
      const name = g.dataset.name!;
      const r = cur()[name];
      const patch: Partial<Rect> = e.altKey
        ? { width: Math.max(24, r.width + v[0]), height: Math.max(24, r.height + v[1]) }
        : { x: Math.min(Math.max(0, r.x + v[0]), W - r.width), y: Math.min(Math.max(0, r.y + v[1]), H - r.height) };
      const sim = L.simulate((m) => m.edit(name, patch, intentFor(patch))) as AnyResult;
      live = sim; liveSrc = `${e.altKey ? 'resize' : 'move'} ${name} (keyboard)`;
      const res = L.transaction((m) => m.edit(name, patch, intentFor(patch)), { name: `${e.altKey ? 'Resize' : 'Move'} ${name}` }) as AnyResult;
      commit(res, `${e.altKey ? 'resize' : 'move'} ${name}`);
      paintAll();
      nodes[name].g.focus();
    });

    // seed the form: a sensible first recipe for the default layout
    F('k').value = 'align';
    (root.querySelectorAll('[data-f="mem"]') as NodeListOf<HTMLInputElement>).forEach((c) => { c.checked = c.value === 'note' || c.value === 'badge'; });
    F('edge').value = 'right';
    F('item').value = 'note';
    F('anchor').value = 'photo';
    showFields();
    sync = startMirror();
    paintAll();
    showTab(tab);

    return () => { disposed = true; drag = null; recorder.stop(); sync?.stop(); root.remove(); };
  },
} satisfies Playground;
