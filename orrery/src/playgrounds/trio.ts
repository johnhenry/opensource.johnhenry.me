import type { Playground } from '../registry';
import { readState, writeState, copyLink } from '../state';
import './trio.css';
import { draw, cleanData, DATA_DEFAULTS, KINDS, MODES, SCENE_TITLES, type Env, type Kind, type Mode, type SceneData, type SceneReport, type Contract } from './trio-scenes';

// window-algebra: the desk (state, history, floating windows, <wa-stage>, chrome, keyboard input).
import { createState, createWindowManager, THEME_CSS, RULES_CSS } from '@johnhenry/window-algebra';
import { lazySurface, createOverlay } from '@johnhenry/window-algebra/browser';
import { defineWindowAlgebraElement, type WindowAlgebraElement } from '@johnhenry/window-algebra/element';
// constrain: links between floating windows (kept in the manager's extension-data slot, so they share window-algebra's history).
import { floatingWindows, createSnap, createLinkOverlay, linkRules } from '@johnhenry/constrain/window-algebra';

/**
 * Trio Desk (id: trio). One desk, three libraries, one result contract.
 *
 *   window-algebra  the windows: <wa-stage>, floating windows, undo/redo, and the single history every edit lands in. Each
 *                   window carries its scene's state in its own `data`, so a scene is a pure function of the desk state.
 *   constrain       two layers. Between windows: links (equal widths, aligned tops, a gap) made by a Shift-release, carried by
 *                   `floatingWindows` policies. Inside each scene: `createTopLeftSolver` places the labels.
 *   ecmanim         every window hosts a live scene. `attachPlacementHook` + `inspectFrame` measure and place the labels, and
 *                   a resize re-lays them out. Scenes pause when their window is not visible, and run at a capped frame rate.
 */

type Wins = Record<string, any>;
const IGNORED = ['window/focus', 'window/raise'] as const;
const isIgnored = (type: unknown) => (IGNORED as readonly unknown[]).includes(type);
const esc = (s: unknown) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const CONTRACT_URL = 'https://opensource.johnhenry.me/constrain/shared-contract/';
const FPS_CAP = 20;
/** window-algebra's history.limit, and so the most steps the scrubber's mirror keeps. */
const HISTORY_MAX = 200;

const DEFAULTS = { m: 'constrain', lk: true, c: '', t: '', o: '', n: 6, pin: false, on: 7 };

interface Box { x: number; y: number; width: number; height: number }
const boxStr = (b: Box) => [b.x, b.y, b.width, b.height].map((v) => Math.round(v)).join('.');
function parseBox(s: unknown): Box | null {
  const p = String(s ?? '').split('.').map(Number);
  return p.length === 4 && p.every(Number.isFinite) && p[2] >= 160 && p[3] >= 120 ? { x: p[0], y: p[1], width: p[2], height: p[3] } : null;
}
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The default desk, from the stage's size: the chart (left), the title card beside it, the orbit under the chart. */
function defaultBoxes(W: number, H: number): Record<Kind, Box> {
  const pad = 16, gap = 16;
  const cw = clamp(Math.round(W * 0.48), 300, 640);
  const ch = clamp(Math.round(H * 0.46), 210, 340);
  const tw = clamp(W - pad * 2 - cw - gap, 200, 520);
  const oh = clamp(H - ch - pad * 2 - gap, 170, 320);
  return {
    chart: { x: pad, y: pad, width: cw, height: ch },
    title: { x: pad + cw + gap, y: pad, width: tw, height: ch },
    orbit: { x: pad, y: pad + ch + gap, width: cw, height: oh },
  };
}
const LINKS = [
  { id: 'chart-title', members: ['chart', 'title'], axis: 'x', gap: 16, size: 'height', align: 'start' },
  { id: 'chart-orbit', members: ['chart', 'orbit'], axis: 'y', gap: 16, size: 'width', align: 'start' },
] as const;
const LINK_TEXT: Record<string, string> = { 'chart-title': 'tops aligned, equal heights, 16 apart', 'chart-orbit': 'equal widths, lefts aligned, 16 apart' };

async function loadEnv(): Promise<Env> {
  const [lib, m, ecm] = await Promise.all([import('@johnhenry/ecmanim/browser'), import('@johnhenry/ecmanim/measure'), import('@johnhenry/constrain/ecmanim')]);
  return { lib, m, createTopLeftSolver: (ecm as any).createTopLeftSolver };
}

const toContract = (r: any): Contract | null => {
  if (!r || typeof r !== 'object' || typeof r.ok !== 'boolean') return null;
  const out: Contract = { ok: r.ok, outcome: String(r.outcome ?? (r.ok ? 'applied' : 'rejected')) };
  if (!r.ok) { out.reason = String(r.reason ?? 'unknown'); out.category = String(r.category ?? r.event?.category ?? 'unknown'); }
  return out;
};

/* ───────────────────────────── scene hosts: one canvas per window ───────────────────────────── */

interface Ctx {
  env: Env;
  mode(): Mode;
  dataOf(kind: Kind): SceneData;
  setData(kind: Kind, patch: Partial<SceneData>): void;
  clock(): number;
  reported(kind: Kind, rep: SceneReport): void;
  hosts: Set<SceneHost>;
}

class SceneHost {
  readonly canvas = Object.assign(document.createElement('canvas'), { className: 'tr-canvas-el' });
  readonly status = document.createElement('div');
  readonly wrap = document.createElement('div');
  size = { w: 0, h: 0 };
  visible = false;
  dirty = true;
  last: SceneReport | null = null;
  draws = 0;
  private ro: ResizeObserver;
  private io: IntersectionObserver;
  constructor(readonly kind: Kind, readonly root: HTMLElement, private ctx: Ctx) {
    this.wrap.className = 'tr-canvas';
    this.status.className = 'tr-status';
    this.status.dataset.kind = kind;
    this.wrap.append(this.canvas);
    root.append(this.wrap, this.status);
    this.ro = new ResizeObserver((es) => {
      const r = es[0].contentRect;
      this.size = { w: Math.max(0, Math.floor(r.width)), h: Math.max(0, Math.floor(r.height)) };
      this.dirty = true;
    });
    this.ro.observe(this.wrap);
    this.io = new IntersectionObserver((es) => { this.visible = es[es.length - 1].isIntersecting; if (this.visible) this.dirty = true; });
    this.io.observe(this.wrap);
    ctx.hosts.add(this);
  }
  get running() { return this.visible && !document.hidden && this.size.w >= 120 && this.size.h >= 90; }
  get animated() { return this.kind === 'orbit' && this.ctx.dataOf('orbit').run; }
  poke() { this.dirty = true; }
  step() {
    // Off screen (or a hidden tab) a scene never animates. A change to its size, data or mode is still drawn once, so a readout
    // (the contract card, the overlap counts) never goes stale; after that it is idle.
    const usable = !document.hidden && this.size.w >= 120 && this.size.h >= 90;
    if (!usable || (!this.running && !this.dirty)) return;
    const data = this.ctx.dataOf(this.kind), mode = this.ctx.mode();
    const t = this.kind === 'orbit' ? (data.run ? this.ctx.clock() : 0.35) : 0;
    if (!this.dirty && !(this.animated && this.running)) return;
    this.dirty = false;
    try {
      const rep = draw(this.ctx.env, this.kind, this.canvas, this.size.w, this.size.h, Math.min(2, window.devicePixelRatio || 1), data, mode, t);
      this.last = rep;
      this.draws++;
      this.paintStatus(rep, mode, data.n);
      this.ctx.reported(this.kind, rep);
    } catch (e) {
      this.status.textContent = `scene failed: ${(e as Error).message}`;
      this.status.dataset.error = '1';
      console.error(e);
    }
  }
  private paintStatus(r: SceneReport, mode: Mode, n: number) {
    const s = this.status;
    s.dataset.overlaps = String(r.overlaps); s.dataset.cut = String(r.cut); s.dataset.n = String(n); s.dataset.w = String(this.size.w); s.dataset.h = String(this.size.h);
    s.dataset.placement = mode; s.dataset.draws = String(this.draws); s.dataset.moved = r.moved.toFixed(2);
    s.dataset.hook = r.hook ? `${r.hook.ok ? 'ok' : 'rejected'}:${r.hook.outcome}` : 'none';
    delete s.dataset.error;
    const chip = (label: string, v: string | number, bad: boolean) => `<span class="tr-chip ${bad ? 'bad' : 'good'}">${label} <b>${v}</b></span>`;
    s.innerHTML = `${chip('overlaps', r.overlaps, r.overlaps > 0)}${chip('clipped', r.cut, r.cut > 0)}<span class="tr-chip">moved <b>${r.moved.toFixed(1)}</b></span>`
      + (r.hook ? `<span class="tr-chip ${r.hook.ok ? 'good' : 'bad'}">hook <b>${esc(r.hook.outcome)}</b></span>` : '') + `<span class="tr-chip">${this.size.w}×${this.size.h}</span>`;
  }
  dispose() {
    this.ro.disconnect();
    this.io.disconnect();
    this.ctx.hosts.delete(this);
    this.root.replaceChildren();
  }
}

/** The window body: the scene's canvas, its report, and the few controls whose values live in the window's `data`. */
function mountScene(body: Element, kind: Kind, ctx: Ctx): () => void {
  const root = document.createElement('div');
  root.className = 'tr-win';
  root.dataset.kind = kind;
  body.append(root);
  const stage = document.createElement('div');
  stage.className = 'tr-win-stage';
  const bar = document.createElement('div');
  bar.className = 'tr-win-bar';
  root.append(stage, bar);
  const host = new SceneHost(kind, stage, ctx);
  const d = ctx.dataOf(kind);
  const label = kind === 'chart' ? 'series' : kind === 'title' ? 'chips' : 'moons';
  const max = kind === 'chart' ? 6 : kind === 'title' ? 3 : 4, min = kind === 'chart' ? 3 : kind === 'title' ? 1 : 2;
  bar.innerHTML = `<label>${label} <input type="range" min="${min}" max="${max}" step="1" value="${d.n}" data-scene-n="${kind}"> <span class="tr-n">${d.n}</span></label>`
    + (kind === 'orbit' ? `<label class="tr-chk"><input type="checkbox" data-scene-run ${d.run ? 'checked' : ''}> animate</label>` : '')
    + (kind !== 'title' ? `<label class="tr-chk" title="Pin two labels to one corner: no layout can satisfy both, so the hook rejects the plan and keeps the last good one"><input type="checkbox" data-scene-pin="${kind}" ${d.pin ? 'checked' : ''}> conflicting pin</label>` : '');
  const nIn = bar.querySelector<HTMLInputElement>('[data-scene-n]')!;
  const onN = () => ctx.setData(kind, { n: Number(nIn.value) });
  nIn.addEventListener('change', onN);
  const run = bar.querySelector<HTMLInputElement>('[data-scene-run]');
  const onRun = () => ctx.setData(kind, { run: run!.checked });
  run?.addEventListener('change', onRun);
  const pin = bar.querySelector<HTMLInputElement>('[data-scene-pin]');
  const onPin = () => ctx.setData(kind, { pin: pin!.checked });
  pin?.addEventListener('change', onPin);
  const sync = () => {
    const cur = ctx.dataOf(kind);
    if (Number(nIn.value) !== cur.n) nIn.value = String(cur.n);
    (bar.querySelector('.tr-n') as HTMLElement).textContent = String(cur.n);
    if (run && run.checked !== cur.run) run.checked = cur.run;
    if (pin && pin.checked !== cur.pin) pin.checked = cur.pin;
  };
  (root as any).__sync = sync;
  host.poke();
  return () => {
    nIn.removeEventListener('change', onN);
    run?.removeEventListener('change', onRun);
    pin?.removeEventListener('change', onPin);
    host.dispose();
    root.remove();
  };
}

/* ───────────────────────────── the desk ───────────────────────────── */

function mountTrio(host: HTMLElement, env: Env): () => void {
  const init = readState(DEFAULTS) as Record<string, any>;
  let disposed = false;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const later = (fn: () => void, ms: number) => { const t = setTimeout(() => { timers.delete(t); if (!disposed) fn(); }, ms); timers.add(t); };

  const style = document.createElement('style');
  style.setAttribute('data-pg-trio', '');
  style.textContent = `${THEME_CSS}\n${RULES_CSS}`;
  document.head.append(style);

  const root = document.createElement('div');
  root.className = 'tr-root';
  root.innerHTML = `
    <div class="tr-pipeline" data-pipeline aria-label="How the libraries line up"></div>
    <div class="tr-controls panel">
      <div class="tr-row" role="group" aria-label="Label placement">
        <span class="tr-label">Labels</span>${MODES.map((m) => `<button class="tr-chip-btn" data-mode="${m}" aria-pressed="false">${m}</button>`).join('')}
        <span class="tr-why">How every scene places its labels: <b>constrain</b> (createTopLeftSolver), ecmanim's <b>stacking</b> solver, or <b>native</b> (nothing corrects the authored positions).</span>
      </div>
      <div class="tr-row" role="group" aria-label="Windows">
        <span class="tr-label">Windows</span>
        <label class="tr-chk" title="Off: connection.bypass.hold(), so every window moves alone. The links are kept."><input type="checkbox" data-links> links on</label>
        <button class="btn" data-act="narrower" title="Resize the chart 40px narrower: the orbit follows its width, the title card its height">Narrower chart</button>
        <button class="btn" data-act="wider">Wider chart</button>
        <button class="btn" data-act="shorter">Shorter chart</button>
        <button class="btn" data-act="taller">Taller chart</button>
        <button class="btn" data-act="sweep" title="Sweep the chart from wide to narrow and back, one history step per stop">Sweep</button>
        <button class="btn" data-act="scripted" title="wm.beginEdit(): a resize driven by script, committed as one undo step">Edit session: commit</button>
        <button class="btn" data-act="scriptedcancel" title="The same session, cancelled: every window goes back and no undo step is left">Edit session: cancel</button>
        <button class="btn" data-act="reset">Reset desk</button>
        <button class="btn" data-act="copy">Copy link</button>
        <span class="tr-why" data-msg role="status" aria-live="polite"></span>
      </div>
      <div class="tr-row tr-scrub" role="group" aria-label="History">
        <span class="tr-label">History</span>
        <button class="btn" data-act="undo" disabled>Undo</button>
        <button class="btn" data-act="redo" disabled>Redo</button>
        <input type="range" class="tr-slider" min="0" max="0" value="0" step="1" data-scrub aria-label="Replay position: one step per undoable edit, windows, links and scenes together">
        <span class="tr-stat" data-pos>step 0 / 0</span>
        <button class="btn" data-act="replay" title="Go back to the first state, then play every step forward">Replay</button>
        <ol class="tr-steps" data-steps aria-label="History steps, oldest first"></ol>
      </div>
    </div>
    <wa-stage class="tr-stage" aria-label="Trio desk windows"></wa-stage>
    <section class="panel tr-linkpanel" aria-label="Links">
      <div class="tr-row" role="group" aria-label="Links">
        <span class="tr-label">Links</span>
        <span class="tr-stat" data-linkcount>0 links</span>
        <button class="btn" data-act="armsnap" aria-pressed="false" title="The touch alternative to holding Shift: the next release becomes a link (snap.arm())">Link next drop</button>
        <button class="btn" data-act="bypassnext" aria-pressed="false" title="connection.bypass.next(): the next gesture ignores the links (or hold Alt as you start a drag)">Ignore links once</button>
        <ul class="tr-links" data-links-list aria-label="Links"></ul>
        <span class="tr-why" data-link-msg role="status" aria-live="polite">Shift-release a drag beside another window to link them; Alt as you start a drag bypasses the links.</span>
      </div>
    </section>
    <section class="panel tr-contract" aria-label="One result contract from three libraries">
      <h3>One contract, three libraries</h3>
      <p class="tr-why">Window Algebra, Constrain and ecmanim never import each other, yet every answer has the same shape: <code>{ ok, outcome }</code>, and on a refusal <code>reason</code> and <code>category</code>. These are the latest real results from each, live as you drag. <a href="${CONTRACT_URL}" target="_blank" rel="noopener">The shared contract</a>.</p>
      <div class="tr-cards" data-cards></div>
      <div class="tr-row">
        <button class="btn primary" data-act="provoke" title="A move of a window that is not there, a link to it, and a pin no layout can satisfy">Provoke a refusal in each</button>
        <button class="btn" data-act="clearpin">Clear the pin</button>
        <span class="tr-stat" data-shape role="status"></span>
      </div>
    </section>
    <details class="panel tr-explain" open><summary>What's happening</summary><div class="tr-explain-body">
      <p><b>The desk is the only state.</b> Each window's scene (series count, animate, pin) lives in the window's own <code>data</code>, set with <code>window/set-data</code>, and a scene is a pure function of its size, that data and the label mode. So Undo, Redo, the scrubber and Replay change the desk, and the scenes just redraw: nothing else has to be replayed.</p>
      <p><b>window-algebra</b> owns the windows and the one history. <b>Edit session</b> resizes the chart with <code>wm.beginEdit()</code>, the call a custom grip or a script uses, then commits or cancels it. A whole drag is one step, focus and raise are kept out of it (<code>history.ignore</code>), and a link edit is a step too because the links live in the manager's extension-data slot.</p>
      <p><b>Constrain, between windows:</b> <code>floatingWindows()</code> installs two policies, so a drag or resize of one window carries its partners. The default desk has two links, chart to title (aligned tops, equal heights) and chart to orbit (equal widths, aligned lefts). Hold <kbd>Shift</kbd> as you release a drag beside another window to link them (<code>createSnap</code>); <code>createLinkOverlay</code> draws and explains a link when you inspect it; <kbd>Alt</kbd> at the start of a drag, or "links on" off, bypasses them.</p>
      <p><b>Constrain, inside windows:</b> a resize changes the part of the world the scene shows, so the same labels have less room. The scene re-measures and ecmanim's <code>attachPlacementHook</code> asks <code>createTopLeftSolver()</code> (through <code>adaptTopLeftSolver</code>) to place them again, then <code>inspectFrame</code> counts what still overlaps or is cut off. Switch Labels to <b>native</b> and shrink the chart to see what the placement is doing.</p>
      <p><b>Performance.</b> One loop drives every scene, capped at ${FPS_CAP} frames a second. A scene is drawn only when its window is on screen (an IntersectionObserver), the tab is visible and its size is usable, and a still scene is drawn only when its size, data or mode changes.</p>
    </div></details>`;
  host.append(root);

  const $ = <T extends Element = HTMLElement>(sel: string) => root.querySelector(sel) as T;
  const stage = $<WindowAlgebraElement>('wa-stage');
  const msgEl = $('[data-msg]');
  const linkMsgEl = $('[data-link-msg]');
  const say = (t: string) => { msgEl.textContent = t; };
  const linkNote = (t: string) => { linkMsgEl.textContent = t; };

  /* ---- the desk's initial state: built on a throwaway manager, so the real one's history starts clean at this state ---- */
  const W = Math.max(stage.clientWidth, 640), H = Math.max(stage.clientHeight, 420);
  const boxes = defaultBoxes(W, H);
  const urlBox: Record<Kind, Box | null> = { chart: parseBox(init.c), title: parseBox(init.t), orbit: parseBox(init.o) };
  const seedFloat = floatingWindows({ stage: { width: W, height: H } });
  const seed = createWindowManager({ state: createState({ layout: { type: 'master-stack' } as any, config: { gap: 8, inset: 8 } }), policies: seedFloat.policies, extensionData: seedFloat.extensionData } as any);
  const seedConn = seedFloat.connect(seed as any);
  const urlN = Number(init.n);
  const seedData = (k: Kind): SceneData => cleanData(k, k === 'chart' ? { n: Number.isFinite(urlN) ? urlN : DATA_DEFAULTS.chart.n, pin: init.pin === true } : DATA_DEFAULTS[k]);
  const openWanted = clamp(Number.isFinite(Number(init.on)) ? Number(init.on) : 7, 0, 7);
  KINDS.forEach((k, i) => {
    if (!(openWanted & (1 << i))) return;
    seed.create({ id: k, title: SCENE_TITLES[k], mode: 'floating', placement: urlBox[k] ?? boxes[k], data: seedData(k), constraints: { minWidth: 220, minHeight: 170 } } as any);
  });
  const present = (id: string) => !!(seed.getState().windows as Wins)[id];
  const linksWanted = !['false', '0', 'no'].includes(String(init.lk));
  let seedLink: unknown = null;
  for (const l of LINKS) if (l.members.every(present)) seedLink = seedConn.add({ ...l, members: [...l.members] } as any, { place: false } as any);
  seedConn.dispose();
  const startState = seed.getState();
  seed.dispose?.();

  const floating = floatingWindows({ stage: null });
  const wm: any = createWindowManager({ state: startState, history: { limit: HISTORY_MAX, ignore: [...IGNORED] }, policies: floating.policies, extensionData: floating.extensionData } as any);
  const connection = floating.connect(wm);
  floating.stage.observe(stage as any);

  /* ---- the contract panel: the latest real result from each library ---- */
  const contracts: Record<'wa' | 'constrain' | 'ecmanim', { r: Contract | null; from: string }> = {
    wa: { r: null, from: 'nothing yet: drag a window' },
    constrain: { r: null, from: 'nothing yet: link or unlink a window' },
    ecmanim: { r: null, from: 'nothing yet' },
  };
  let cardsQueued = false;
  const record = (lib: 'wa' | 'constrain' | 'ecmanim', result: unknown, from: string) => {
    const c = toContract(result);
    if (!c) return;
    contracts[lib] = { r: c, from };
    if (!cardsQueued) { cardsQueued = true; requestAnimationFrame(() => { cardsQueued = false; if (!disposed) renderCards(); }); }
  };
  const CARD_TITLES = { wa: ['window-algebra', 'wm.move / resize, through connection.dispatch'], constrain: ['constrain', 'links: connection.add / snap.link / a refused edit'], ecmanim: ['ecmanim', 'attachPlacementHook result'] } as const;
  function renderCards() {
    const cardsEl = $('[data-cards]');
    cardsEl.innerHTML = (['wa', 'constrain', 'ecmanim'] as const).map((k) => {
      const { r, from } = contracts[k];
      const row = (f: string, v: string | undefined) => `<dt>${f}</dt><dd data-field="${f}" class="${f === 'ok' ? (v === 'true' ? 'good' : 'bad') : ''}">${v === undefined ? '<i>none</i>' : esc(v)}</dd>`;
      return `<article class="tr-card" data-contract="${k}" data-ok="${r ? r.ok : ''}" data-outcome="${r?.outcome ?? ''}">
        <h4>${CARD_TITLES[k][0]}</h4><p class="tr-from">${esc(r ? from : CARD_TITLES[k][1])}</p>
        <dl>${row('ok', r ? String(r.ok) : undefined)}${row('outcome', r?.outcome)}${row('reason', r?.reason)}${row('category', r?.category)}</dl></article>`;
    }).join('');
    const all = Object.values(contracts).map((c) => c.r);
    const shaped = all.every((c) => c && typeof c.ok === 'boolean' && typeof c.outcome === 'string' && (c.ok || (c.reason && c.category)));
    const el = $('[data-shape]');
    el.dataset.same = String(shaped);
    el.textContent = all.every((c) => c) ? (shaped ? 'same shape from all three' : 'shapes differ') : 'waiting for all three';
  }

  /* ---- history: one stack of desk states, so Undo, the scrubber and Replay are one thing ---- */
  let stack: unknown[] = [wm.getState()];
  let labels: string[] = ['start'];
  let pos = 0;
  let lastGesture: unknown = null;
  let replayTimer: ReturnType<typeof setInterval> | null = null;
  const stepLabel = (c: any) => (wm.undoLabel as string | null) ?? (c?.type ? String(c.type).replace(/^window\//, '') : 'change');
  const track = (state: unknown, events: any[], command: any) => {
    if (events.some((e) => e?.type === 'history/changed') && !command) {
      const i = stack.lastIndexOf(state);
      if (i >= 0) pos = i;
      return;
    }
    if (!command) return;
    const token = command.gesture;
    // A cancelled edit session leaves no undo step: drop the one its first update added.
    if (command.intent?.phase === 'cancel' && token != null && lastGesture === token && pos === stack.length - 1 && pos > 0) {
      stack = stack.slice(0, -1);
      labels = labels.slice(0, -1);
      pos--;
      stack[pos] = state;
      lastGesture = null;
      return;
    }
    if (token != null && lastGesture === token && pos === stack.length - 1 && pos > 0) { stack[pos] = state; return; }
    if (command.history === false || (isIgnored(command.type) && command.history !== true)) { lastGesture = null; stack[pos] = state; return; }
    stack = [...stack.slice(0, pos + 1), state];
    labels = [...labels.slice(0, pos + 1), stepLabel(command)];
    if (stack.length > HISTORY_MAX + 1) {
      stack = stack.slice(-(HISTORY_MAX + 1));
      labels = labels.slice(-(HISTORY_MAX + 1));
    }
    pos = stack.length - 1;
    lastGesture = token ?? null;
  };
  const goto = (i: number) => {
    lastGesture = null;
    const target = clamp(i, 0, stack.length - 1);
    let guard = stack.length + 2;
    while (pos > target && wm.canUndo && guard-- > 0) { const before = pos; wm.undo(); if (pos === before) pos--; }
    while (pos < target && wm.canRedo && guard-- > 0) { const before = pos; wm.redo(); if (pos === before) pos++; }
  };
  const stopReplay = () => { if (replayTimer) { clearInterval(replayTimer); replayTimer = null; } $('[data-act="replay"]').textContent = 'Replay'; };

  /* ---- scenes ---- */
  const hosts = new Set<SceneHost>();
  const t0 = performance.now();
  let mode: Mode = (MODES as string[]).includes(String(init.m)) ? (init.m as Mode) : 'constrain';
  const dataOf = (k: Kind): SceneData => cleanData(k, ((wm.getState().windows as Wins)[k]?.data) ?? DATA_DEFAULTS[k]);
  const ctx: Ctx = {
    env, hosts,
    mode: () => mode,
    dataOf,
    setData(kind, patch) {
      if (!(wm.getState().windows as Wins)[kind]) return;
      wm.dispatch({ type: 'window/set-data', id: kind, data: { ...dataOf(kind), ...patch } });
    },
    clock: () => 0.15 + (performance.now() - t0) / 1000 * 0.55,
    reported(kind, rep) {
      if (rep.hook && (kind === 'chart' || !contracts.ecmanim.r)) record('ecmanim', rep.hook, `placement hook on the ${kind} scene (${mode})`);
    },
  };
  const surfaces = new Map<string, ReturnType<typeof lazySurface>>();
  const surfaceFor = (id: string) => {
    if (!(KINDS as string[]).includes(id) || !(wm.getState().windows as Wins)[id]) return undefined;
    if (!surfaces.has(id)) surfaces.set(id, lazySurface((body) => mountScene(body, id as Kind, ctx)));
    return surfaces.get(id);
  };

  defineWindowAlgebraElement();
  stage.configure({
    wm,
    surfaceFor,
    chrome: { buttons: ['minimize', 'maximize', 'close'] },
    input: {
      keyboard: true, announce: true,
      dispatch: (command: any) => {
        const r = connection.dispatch(command);
        if (!isIgnored(command?.type)) record('wa', r, `${String(command?.type).replace('window/', '')} ${command?.id ?? ''} (a drag or a key)`);
        return r;
      },
    },
  } as any);

  /* ---- Constrain's window-algebra adapter: links, the Shift-release snap, the overlay, bypass ---- */
  const overlay = createOverlay({ root: stage, wm } as any);
  const snap = createSnap(wm, connection, { threshold: 28, modifier: 'Shift', gap: 'measured', size: 'none' });
  let selectedLink: string | null = null;
  const view = createLinkOverlay(overlay as any, { wm, connection, snap, onSelect: (id) => { selectedLink = id; renderLinks(); } });
  let releaseHold: (() => void) | null = null;
  const releases: Array<() => void> = [
    snap.attach(document),
    connection.onRejected((r: any) => { linkNote(r.message); record('constrain', { ok: false, outcome: 'rejected', reason: r.reason, category: r.event?.category ?? 'conflict' }, `refused: ${r.message}`); }),
    snap.onResult((r: any) => { linkNote(r.ok ? `linked ${r.window} to ${r.candidate?.target} (one undo step: the drop and the link)` : `no link: ${r.message}`); record('constrain', r, `snap.link ${r.window} to ${r.candidate?.target ?? '?'}`); }),
    connection.bypass.subscribe(() => renderLinks()),
    snap.subscribe(() => renderLinks()),
  ];
  const onStagePointerDown = (e: PointerEvent) => {
    if (!e.altKey || !e.isPrimary) return;
    const release = connection.bypass.hold();
    const done = () => { release(); removeEventListener('pointerup', done, true); removeEventListener('pointercancel', done, true); };
    addEventListener('pointerup', done, true); addEventListener('pointercancel', done, true);
  };
  stage.addEventListener('pointerdown', onStagePointerDown, true);
  const linksBox = $<HTMLInputElement>('[data-links]');
  let linksOn = linksWanted;
  function setLinksOn(on: boolean) {
    linksOn = on;
    linksBox.checked = on;
    if (on) { releaseHold?.(); releaseHold = null; } else if (!releaseHold) releaseHold = connection.bypass.hold();
    linkNote(on ? 'links on: linked windows move and resize together' : 'links off: bypassed, every window moves alone (the links are kept)');
  }
  const onLinksBox = () => { setLinksOn(linksBox.checked); writeUrl(); };
  linksBox.addEventListener('change', onLinksBox);
  setLinksOn(linksOn);
  if (linksOn) linkNote('Shift-release a drag beside another window to link them; Alt as you start a drag bypasses the links.');

  function renderLinks() {
    if (disposed) return;
    const links = connection.links as any[];
    const cnt = $('[data-linkcount]');
    cnt.textContent = `${links.length} link${links.length === 1 ? '' : 's'}`;
    cnt.dataset.count = String(links.length);
    $('[data-act="armsnap"]').setAttribute('aria-pressed', String(snap.armed));
    $('[data-act="bypassnext"]').setAttribute('aria-pressed', String(connection.bypass.pending));
    $('[data-links-list]').innerHTML = links.length
      ? links.map((l) => `<li data-link-id="${esc(l.id)}" data-state="${esc(l.status.state)}" class="${l.id === selectedLink ? 'sel' : ''}"><b>${l.members.map((m: any) => esc(m.id)).join(' + ')}</b> <span>${esc(LINK_TEXT[l.id] ?? `${l.axis === 'x' ? 'side by side' : 'stacked'}, gap ${l.gap}, size ${l.size}`)}</span> <span class="tr-st">${l.status.state === 'suspended' ? `suspended: ${[...new Set(l.status.reasons.map((r: any) => r.reason))].join(', ')}` : esc(l.status.state)}</span>`
        + `<button class="tr-mini" data-act="link-inspect" data-link-id="${esc(l.id)}">Inspect</button><button class="tr-mini" data-act="link-toggle" data-link-id="${esc(l.id)}">${l.enabled ? 'Turn off' : 'Turn on'}</button><button class="tr-mini" data-act="link-remove" data-link-id="${esc(l.id)}">Unlink</button></li>`).join('')
      : '<li class="empty">no links: drag one window beside another and release holding Shift</li>';
  }
  function linkAction(act: string, id: string) {
    if (act === 'link-inspect') {
      const open = selectedLink !== id;
      view.select(open ? id : null);
      selectedLink = open ? id : null;
      const link: any = (connection.links as any[]).find((l) => l.id === id);
      if (open && link) linkNote(`${id}: ${linkRules(link).map((r) => `${r.kind} (${r.windows.join(', ')})`).join('; ')}.`);
    } else if (act === 'link-toggle') {
      const r: any = connection.toggle(id);
      record('constrain', r, `connection.toggle ${id}`);
      if (r?.ok === false) linkNote(`not possible: ${r.message}`);
    } else if (act === 'link-remove') {
      if (selectedLink === id) { view.select(null); selectedLink = null; }
      record('constrain', connection.remove(id), `connection.remove ${id}`);
      linkNote(`unlinked ${id} (one undo step)`);
    }
    renderLinks();
  }

  /* ---- refresh: the pipeline chips, history controls and the URL ---- */
  const undoBtn = $<HTMLButtonElement>('[data-act="undo"]');
  const redoBtn = $<HTMLButtonElement>('[data-act="redo"]');
  const slider = $<HTMLInputElement>('[data-scrub]');
  function paintPipeline() {
    if (disposed) return;
    const wins = Object.keys(wm.getState().windows as Wins);
    let overlaps = 0, cut = 0, labelsN = 0, running = 0, paused = 0;
    for (const h of hosts) { if (h.last) { overlaps += h.last.overlaps; cut += h.last.cut; labelsN += h.last.labels; } h.running ? running++ : paused++; }
    const pl = $('[data-pipeline]');
    pl.dataset.overlaps = String(overlaps); pl.dataset.cut = String(cut); pl.dataset.running = String(running); pl.dataset.paused = String(paused);
    pl.innerHTML = `<span class="tr-pchip"><b>window-algebra</b> ${wins.length} windows · ${stack.length - 1} step${stack.length === 2 ? '' : 's'}</span><span class="tr-arrow">→</span>`
      + `<span class="tr-pchip"><b>constrain</b> ${(connection.links as any[]).length} links · labels by ${esc(mode)}</span><span class="tr-arrow">→</span>`
      + `<span class="tr-pchip"><b>ecmanim</b> ${labelsN} labels · <span class="${overlaps + cut ? 'bad' : 'ok'}">${overlaps} overlaps, ${cut} clipped</span> · ${running} scene${running === 1 ? '' : 's'} running, ${paused} paused (≤${FPS_CAP} fps)</span>`;
  }
  function refresh() {
    if (disposed) return;
    for (const b of root.querySelectorAll<HTMLElement>('button[data-mode]')) b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
    for (const b of root.querySelectorAll<HTMLElement>('button[data-mode]')) b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
    paintPipeline();
    undoBtn.disabled = !wm.canUndo;
    redoBtn.disabled = !wm.canRedo;
    slider.max = String(stack.length - 1);
    slider.value = String(pos);
    const p = $('[data-pos]');
    p.textContent = `step ${pos} / ${stack.length - 1}: ${labels[pos]}`;
    p.dataset.pos = String(pos); p.dataset.total = String(stack.length - 1);
    $('[data-steps]').innerHTML = labels.slice(1, 13).map((l, i) => `<li class="${i + 1 === pos ? 'now' : i + 1 > pos ? 'redo' : ''}">${esc(l)}</li>`).join('') + (labels.length > 13 ? `<li class="redo">+${labels.length - 13}</li>` : '');
    renderLinks();
  }
  const syncScenes = () => {
    for (const el of root.querySelectorAll<HTMLElement>('.tr-win')) (el as any).__sync?.();
    for (const h of hosts) h.poke();
  };
  const placementOf = (id: string): Box | null => { const p = (wm.getState().windows as Wins)[id]?.placement; return p ? { x: p.x, y: p.y, width: p.width, height: p.height } : null; };
  function writeUrl() {
    const d = dataOf('chart');
    writeState({
      m: mode, lk: linksOn, n: d.n, pin: d.pin,
      c: placementOf('chart') ? boxStr(placementOf('chart')!) : '', t: placementOf('title') ? boxStr(placementOf('title')!) : '', o: placementOf('orbit') ? boxStr(placementOf('orbit')!) : '',
      on: KINDS.reduce((n, k, i) => n | ((wm.getState().windows as Wins)[k] ? 1 << i : 0), 0),
    }, DEFAULTS);
  }
  const unsubscribe = wm.subscribe((state: unknown, events: any[], command: any) => { track(state, events, command); syncScenes(); refresh(); writeUrl(); });
  refresh();
  if (seedLink) record('constrain', seedLink, 'connection.add: the desk\'s default link');
  record('wa', { ok: true, outcome: 'applied' }, 'wm.create: the desk\'s three windows');
  renderCards();

  /* ---- the one driver: every scene, capped, only the visible ---- */
  let raf = 0, lastTick = 0, lastPipe = 0;
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    if (now - lastTick < 1000 / FPS_CAP - 2) return;
    lastTick = now;
    for (const h of hosts) h.step();
    if (now - lastPipe > 400) { lastPipe = now; paintPipeline(); }
  };
  raf = requestAnimationFrame(tick);

  /* ---- actions ---- */
  const resizeChart = (dw: number, dh: number) => {
    const b = placementOf('chart');
    if (!b) { say('open the chart window first'); return; }
    const r = wm.resize('chart', { width: Math.max(240, b.width + dw), height: Math.max(180, b.height + dh) });
    record('wa', r, `wm.resize chart ${dw ? `width ${dw > 0 ? '+' : ''}${dw}` : `height ${dh > 0 ? '+' : ''}${dh}`}`);
    say(r?.ok === false ? `refused: ${r.reason}${r.message ? ` (${r.message})` : ''}` : `chart ${Math.round(placementOf('chart')!.width)}×${Math.round(placementOf('chart')!.height)}`);
  };
  let sweeping = false;
  async function sweep() {
    if (sweeping) return;
    sweeping = true;
    const b = placementOf('chart');
    if (!b) { sweeping = false; return; }
    const w0 = b.width;
    const widths = [w0 - 80, w0 - 160, w0 - 230, w0 - 160, w0 - 80, w0].map((w) => Math.max(240, Math.round(w)));
    say('sweeping the chart narrower and back: watch the labels re-place');
    for (const w of widths) {
      if (disposed) break;
      const r = wm.resize('chart', { width: w });
      record('wa', r, `wm.resize chart width ${w}`);
      await new Promise((res) => later(() => res(null), 520));
    }
    sweeping = false;
    say('sweep done: every stop is a history step, so Replay plays it again');
  }
  /** The same thing a pointer drag gets, from a script: one edit session with update, then commit or cancel. */
  let editing = false;
  async function scripted(commit: boolean) {
    if (editing || sweeping) return;
    if (!placementOf('chart')) { say('open the chart window first'); return; }
    const edit: any = wm.beginEdit('chart', { kind: 'resize', edge: 'se', label: 'Scripted resize' });
    if (!edit.ok) { say(`refused: ${edit.reason}`); return; }
    editing = true;
    say(`edit session open: ${commit ? 'commit' : 'cancel'} follows`);
    for (let i = 1; i <= 5 && !disposed; i++) {
      edit.update({ dx: -20 * i, dy: -8 * i }); // totals since the session began
      await new Promise((res) => later(() => res(null), 120));
    }
    editing = false;
    if (disposed) { edit.cancel(); return; }
    const r = commit ? edit.commit() : edit.cancel();
    record('wa', r, `wm.beginEdit chart, ${commit ? 'commit' : 'cancel'}`);
    say(r?.ok === false ? `refused: ${r.reason}` : commit ? 'committed: one undo step, "Scripted resize"' : 'cancelled: the windows are back and there is no new step');
    refresh();
  }
  function openWindow(k: Kind) {
    if ((wm.getState().windows as Wins)[k]) return;
    const r = wm.create({ id: k, title: SCENE_TITLES[k], mode: 'floating', placement: defaultBoxes(Math.max(stage.clientWidth, 640), Math.max(stage.clientHeight, 420))[k], data: DATA_DEFAULTS[k], constraints: { minWidth: 220, minHeight: 170 } });
    record('wa', r, `wm.create ${k}`);
  }
  function resetDesk() {
    stopReplay();
    for (const k of KINDS) if ((wm.getState().windows as Wins)[k]) wm.close(k);
    connection.prune();
    const bx = defaultBoxes(Math.max(stage.clientWidth, 640), Math.max(stage.clientHeight, 420));
    wm.transaction((m: any) => {
      for (const k of KINDS) m.create({ id: k, title: SCENE_TITLES[k], mode: 'floating', placement: bx[k], data: DATA_DEFAULTS[k], constraints: { minWidth: 220, minHeight: 170 } });
    }, { name: 'Reset desk' } as any);
    for (const l of LINKS) record('constrain', connection.add({ ...l, members: [...l.members] } as any, { place: false } as any), `connection.add ${l.id}`);
    mode = 'constrain';
    setLinksOn(true);
    say('desk reset: three windows, two links');
  }
  function provoke() {
    record('wa', wm.move('ghost', { x: 0 }), 'wm.move of a window that is not there');
    record('constrain', connection.add({ members: ['chart', 'ghost'] } as any), 'connection.add a link to a window that is not there');
    if ((wm.getState().windows as Wins).chart) {
      if (mode !== 'constrain') { mode = 'constrain'; }
      ctx.setData('chart', { pin: true });
      say('the chart now pins two labels to one corner: ecmanim rejects the plan (unplaced: nothing valid yet), so the labels stay where they were authored');
    }
  }
  const onClick = async (e: Event) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-act],button[data-mode]');
    if (!t || (t as HTMLButtonElement).disabled) return;
    try {
      if (t.dataset.mode) { mode = t.dataset.mode as Mode; syncScenes(); refresh(); writeUrl(); say(`labels now placed by ${mode}`); return; }
      const act = t.dataset.act!;
      if (act === 'undo') { lastGesture = null; wm.undo(); say('undo'); }
      else if (act === 'redo') { lastGesture = null; wm.redo(); say('redo'); }
      else if (act === 'narrower') resizeChart(-40, 0);
      else if (act === 'wider') resizeChart(40, 0);
      else if (act === 'shorter') resizeChart(0, -30);
      else if (act === 'taller') resizeChart(0, 30);
      else if (act === 'sweep') await sweep();
      else if (act === 'scripted') await scripted(true);
      else if (act === 'scriptedcancel') await scripted(false);
      else if (act === 'reset') resetDesk();
      else if (act === 'provoke') provoke();
      else if (act === 'clearpin') { for (const k of KINDS) if (dataOf(k).pin) ctx.setData(k, { pin: false }); say('pins cleared'); }
      else if (act === 'armsnap') { if (snap.armed) snap.disarm(); else { snap.arm(); linkNote('armed: the next drag you release becomes a link'); } renderLinks(); }
      else if (act === 'bypassnext') { if (connection.bypass.pending) connection.bypass.cancel(); else connection.bypass.next(); renderLinks(); }
      else if (act.startsWith('link-')) linkAction(act, t.dataset.linkId ?? '');
      else if (act === 'replay') {
        if (replayTimer) { stopReplay(); return; }
        goto(0);
        t.textContent = 'Stop';
        replayTimer = setInterval(() => { if (pos >= stack.length - 1 || disposed) { stopReplay(); return; } goto(pos + 1); }, 650);
      } else if (act === 'copy') { writeUrl(); await new Promise((r) => later(() => r(null), 200)); await copyLink(); say('link copied'); }
    } catch (err) { say(`error: ${(err as Error).message}`); console.error(err); }
  };
  const controls = $('.tr-controls');
  controls.addEventListener('click', onClick);
  $('.tr-contract').addEventListener('click', onClick);
  $('.tr-linkpanel').addEventListener('click', onClick);
  const onScrub = () => { stopReplay(); goto(Number(slider.value)); say(`step ${pos}: ${labels[pos]}`); };
  slider.addEventListener('input', onScrub);

  return () => {
    disposed = true;
    cancelAnimationFrame(raf);
    for (const t of timers) clearTimeout(t);
    stopReplay();
    controls.removeEventListener('click', onClick);
    $('.tr-contract').removeEventListener('click', onClick);
    $('.tr-linkpanel').removeEventListener('click', onClick);
    slider.removeEventListener('input', onScrub);
    stage.removeEventListener('pointerdown', onStagePointerDown, true);
    linksBox.removeEventListener('change', onLinksBox);
    unsubscribe();
    for (const r of releases) { try { r(); } catch { /* already released */ } }
    releaseHold?.();
    for (const d of [view, snap, connection, overlay]) { try { (d as any).dispose(); } catch { /* already disposed */ } }
    for (const h of [...hosts]) h.dispose(); // every scene loop stops with its host
    root.remove(); // disconnects <wa-stage>: the manager, renderer and input detach
    style.remove();
  };
}

const playground: Playground = {
  id: 'trio',
  title: 'Trio Desk',
  pkg: '@johnhenry/window-algebra',
  hue: 128,
  blurb: 'One contract, three libraries: floating windows that each host a live ecmanim scene, linked by Constrain. Resize one and its partners follow, and every scene re-places its labels.',
  docs: 'https://opensource.johnhenry.me/constrain/shared-contract/',
  mount(host) {
    const shell = document.createElement('div');
    shell.className = 'pg-trio';
    host.append(shell);
    const loading = document.createElement('div');
    loading.className = 'loading';
    loading.textContent = 'loading ecmanim and the placement solver…';
    shell.append(loading);
    let gone = false;
    let teardown: (() => void) | undefined;
    loadEnv().then(
      (env) => {
        if (gone) return;
        loading.remove();
        try { teardown = mountTrio(shell, env); } catch (e) {
          const pre = document.createElement('pre');
          pre.className = 'code';
          pre.textContent = `Trio Desk failed to start:\n${String((e as Error)?.stack ?? e)}`;
          shell.append(pre);
        }
      },
      (e) => { if (!gone) { loading.textContent = `Trio Desk failed to load: ${String((e as Error)?.message ?? e)}`; } },
    );
    return () => { gone = true; teardown?.(); shell.remove(); };
  },
};
export default playground;
