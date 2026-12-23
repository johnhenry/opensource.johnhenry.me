import type { Playground } from '../registry';
import { splitSvg, describeCuts, getCanvas, toPreview, type Canvas, type Piece } from '@johnhenry/svgvs';
import { readState, writeState, copyLink } from '../state';
import './svgvs.css';

/**
 * Vector Knife: @johnhenry/svgvs, live.
 *
 * Every piece on this page comes from the real package: `splitSvg()` makes the
 * output documents, `describeCuts()` gives the path drawn over the picture and
 * the midpoints the "+" handles sit on, `getCanvas()` and `toPreview()` map the
 * pointer onto user units. Nothing here re-implements the splitting. The
 * "untouched" check below strips the wrapper from a real output and compares
 * it with the input, character for character.
 */

const ID = 'svgvs';

type Pt = [number, number];
interface CutState { points: Pt[]; smooth: boolean }

const ART: Record<string, { label: string; svg: string }> = {
  sunset: {
    label: 'sunset',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 320" width="480" height="320">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffd166"/><stop offset=".55" stop-color="#ef476f"/><stop offset="1" stop-color="#5a2a82"/>
    </linearGradient>
    <radialGradient id="sun" cx=".35" cy=".35" r=".8">
      <stop offset="0" stop-color="#fff7d6"/><stop offset="1" stop-color="#ffb703"/>
    </radialGradient>
    <filter id="shadow" x="-30%" y="-30%" width="160%" height="170%">
      <feDropShadow dx="0" dy="6" stdDeviation="6" flood-opacity=".35"/>
    </filter>
  </defs>
  <style>
    .label { font: 700 44px system-ui, sans-serif; letter-spacing: 4px; fill: #fff; }
    .wave { fill: none; stroke: #fff; stroke-width: 5; stroke-linecap: round; stroke-dasharray: 2 12; }
  </style>
  <rect width="480" height="320" rx="24" fill="url(#sky)"/>
  <circle cx="240" cy="120" r="64" fill="url(#sun)" filter="url(#shadow)"/>
  <path class="wave" d="M30 220 C 110 180, 170 260, 240 220 S 370 180, 450 220"/>
  <text class="label" x="240" y="286" text-anchor="middle">SPLIT ME</text>
</svg>`,
  },
  chart: {
    label: 'chart',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 320">
  <rect width="480" height="320" fill="#0f172a"/>
  <g stroke="#334155" stroke-width="1">
    <path d="M40 60H460M40 120H460M40 180H460M40 240H460"/>
  </g>
  <g fill="#38bdf8">
    <rect x="60" y="150" width="48" height="110" rx="4"/><rect x="130" y="100" width="48" height="160" rx="4"/>
    <rect x="200" y="130" width="48" height="130" rx="4"/><rect x="270" y="70" width="48" height="190" rx="4"/>
    <rect x="340" y="110" width="48" height="150" rx="4"/><rect x="410" y="50" width="48" height="210" rx="4"/>
  </g>
  <polyline points="84,140 154,90 224,120 294,60 364,100 434,40" fill="none" stroke="#f472b6" stroke-width="4" stroke-linejoin="round"/>
  <text x="40" y="36" fill="#e2e8f0" font-family="system-ui, sans-serif" font-size="20" font-weight="700">Quarterly output</text>
      <text x="240" y="296" fill="#94a3b8" font-family="system-ui, sans-serif" font-size="14" text-anchor="middle">six bars, one trend line, real text</text>
</svg>`,
  },
  kite: {
    label: 'kite',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 320">
  <defs>
    <linearGradient id="dusk" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#22d3ee"/><stop offset="1" stop-color="#7c3aed"/>
    </linearGradient>
  </defs>
  <rect width="480" height="320" fill="#111827"/>
  <path d="M240 30 L380 150 L240 290 L100 150 Z" fill="url(#dusk)"/>
  <circle cx="60" cy="60" r="28" fill="#fbbf24"/>
  <circle cx="420" cy="70" r="18" fill="#f472b6"/>
  <rect x="30" y="220" width="70" height="60" fill="#34d399"/>
  <rect x="385" y="230" width="60" height="50" fill="#fb7185"/>
  <polygon points="70,120 100,170 40,170" fill="#a3e635"/>
  <polygon points="420,130 450,180 390,180" fill="#60a5fa"/>
</svg>`,
  },
};

const MAX_CUTS = 10;

/** `cols` by `rows` tiles: parallel straight cuts, so the pieces are exact. */
function gridCuts(c: Canvas, cols: number, rows: number): CutState[] {
  const cuts: CutState[] = [];
  for (let i = 1; i < cols; i++) {
    const x = c.x + (c.width * i) / cols;
    cuts.push({ points: [[x, c.y], [x, c.y + c.height]], smooth: true });
  }
  for (let i = 1; i < rows; i++) {
    const y = c.y + (c.height * i) / rows;
    cuts.push({ points: [[c.x + c.width, y], [c.x, y]], smooth: true });
  }
  return cuts;
}

const PRESETS: Record<string, { label: string; cuts: (c: Canvas) => CutState[] }> = {
  halves: { label: 'halves', cuts: (c) => [{ points: [[c.x + c.width / 2, c.y], [c.x + c.width / 2, c.y + c.height]], smooth: true }] },
  quarters: {
    label: 'quarters',
    cuts: (c) => [
      { points: [[c.x + c.width / 2, c.y], [c.x + c.width / 2, c.y + c.height]], smooth: true },
      { points: [[c.x + c.width, c.y + c.height / 2], [c.x, c.y + c.height / 2]], smooth: true },
    ],
  },
  parallel: {
    label: 'parallel',
    cuts: (c) => gridCuts(c, 3, 1),
  },
  wave: {
    label: 'wave',
    cuts: (c) => [{
      points: [0, 0.25, 0.5, 0.75, 1].map((t, i): Pt => [c.x + c.width * t, c.y + c.height * (0.5 + [0, -0.22, 0, 0.22, 0][i])]),
      smooth: true,
    }],
  },
  sliver: {
    label: 'thin sliver',
    // Two curves 0.2% of the width apart: the piece between them is narrower than a coarse sampling cell (try resolution 32).
    cuts: (c) => [0.5005, 0.5025].map((f) => ({
      points: [[c.x + c.width * f, c.y], [c.x + c.width * (f + 0.04), c.y + c.height / 2], [c.x + c.width * f, c.y + c.height]] as Pt[],
      smooth: true,
    })),
  },
  jigsaw: {
    label: 'wave + line',
    cuts: (c) => [
      { points: [0, 0.25, 0.5, 0.75, 1].map((t, i): Pt => [c.x + c.width * t, c.y + c.height * (0.5 + [0, -0.22, 0, 0.22, 0][i])]), smooth: true },
      { points: [[c.x + c.width * 0.62, c.y], [c.x + c.width * 0.38, c.y + c.height]], smooth: true },
    ],
  },
};

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The run splitSvg inserts after the root tag: one <clipPath> per cut, then one clipped <g> per cut. */
const wrapperStart = (cuts: number) => new RegExp(
  `((?:<(?:[\\w.-]+:)?clipPath id="[^"]*">(?:<(?:[\\w.-]+:)?path [^>]*/>)+</(?:[\\w.-]+:)?clipPath>){${cuts}})` +
  `((?:<(?:[\\w.-]+:)?g clip-path="url\\(#[^"]*\\)"(?: data-split-piece="\\w+")?>){${cuts}})`,
);

const NAMESPACES = [' xmlns="http://www.w3.org/2000/svg"', ' xmlns:xlink="http://www.w3.org/1999/xlink"'];

/**
 * Take exactly what splitSvg adds out of one piece and compare the rest with the input: the clip paths and wrapper
 * groups, their closing tags just before the root's, and any xmlns it had to put on the root tag. The document's own
 * clip paths and groups are left where they are. Returns the namespaces that were added, or null if anything else differs.
 */
function addedNamespaces(out: string, original: string, cuts: number): string[] | null {
  const start = wrapperStart(cuts).exec(out);
  if (!start) return null;
  const head = out.slice(0, start.index);
  const after = out.slice(start.index + start[0].length);
  const prefix = /<(?:([\w.-]+):)?g /.exec(start[2])?.[1];
  const close = `</${prefix ? `${prefix}:` : ''}g>`.repeat(cuts);
  const end = after.lastIndexOf(`</${prefix ? `${prefix}:` : ''}svg`);
  if (end < close.length || after.slice(end - close.length, end) !== close) return null;
  const body = after.slice(0, end - close.length);
  const tail = after.slice(end);
  // A self-closing root (<svg .../>) has to be opened up to take the wrapper.
  const selfClosed = (h: string) => body === '' && h.replace(/>$/, '/>') + tail.replace(/^<\/[^>]*>/, '') === original.replace(/\s+\/>/, '/>');
  const candidates: [string, string[]][] = [[head, []]];
  for (const ns of NAMESPACES) {
    for (const [h, added] of [...candidates]) {
      const at = h.lastIndexOf(ns);
      if (at >= 0) candidates.push([h.slice(0, at) + h.slice(at + ns.length), [...added, ns.trim().split('=')[0]]]);
    }
  }
  const hit = candidates.find(([h]) => h + body + tail === original || selfClosed(h));
  return hit ? hit[1] : null;
}

const playground: Playground = {
  id: ID,
  title: 'Vector Knife',
  pkg: '@johnhenry/svgvs',
  hue: 0,
  blurb: 'Cut an SVG into separate files along lines and curves. Text stays text and strokes stay strokes: each piece is the original document behind a clip.',
  docs: 'https://opensource.johnhenry.me/svgvs/',
  mount(host) {
    const defaults = { art: 'sunset', cuts: [] as CutState[], sel: 0, overlap: 0, crop: false, reduce: '', gap: 28, margin: '', res: 0, unclipped: false };
    const st = readState(defaults);
    if (!(st.art in ART)) st.art = 'sunset';
    const offs: (() => void)[] = [];
    const on = <K extends keyof HTMLElementEventMap>(el: EventTarget, type: K | string, fn: (e: any) => void, opts?: AddEventListenerOptions) => {
      el.addEventListener(type, fn as EventListener, opts);
      offs.push(() => el.removeEventListener(type, fn as EventListener, opts));
    };

    const root = document.createElement('div');
    root.className = 'pg-svgvs';
    root.innerHTML = `
      <section class="panel">
        <div class="vs-head">
          <h3>Cut the picture</h3>
          <div class="vs-actions" data-art role="group" aria-label="artwork"></div>
          <button class="btn" data-open title="Cut an SVG file from your computer. You can also drop one anywhere on this planet.">open SVG file…</button>
          <input type="file" data-file accept=".svg,image/svg+xml" hidden>
          <button class="btn" data-copy title="Copy a link to this exact set of cuts">copy link</button>
        </div>
        <p class="hint">Drag a point to move it. Drag a <b>+</b> to bend the cut into a curve. Drag across the picture to redraw the selected cut. Double-click a point to remove it. A cut is extended straight from both ends, so it always divides the whole picture.</p>
        <div class="vs-actions">
          <span class="stat">presets</span><span data-presets class="vs-actions" style="margin:0"></span>
          <span class="vs-grid" role="group" aria-label="grid slicer">
            <input type="number" data-cols min="1" max="6" value="3" aria-label="columns"> ×
            <input type="number" data-rows min="1" max="6" value="2" aria-label="rows">
            <button class="btn" data-grid title="Replace the cuts with a grid of straight lines">grid</button>
          </span>
          <button class="btn" data-add>add cut</button>
          <button class="btn" data-remove>remove cut</button>
          <button class="btn" data-smooth aria-pressed="true" title="Curve smoothly through the points, or join them with straight segments">curved</button>
        </div>
        <div class="grid-2">
          <div class="vs-pane">
            <p class="stat">original · <b data-cutcount></b></p>
            <div class="vs-wrap"><div class="vs-stage vs-source" data-stage>
              <img data-src alt="The artwork being cut">
              <svg class="vs-overlay" data-overlay preserveAspectRatio="none" aria-hidden="true"></svg>
              <div data-badges aria-hidden="true"></div>
              <div data-handles></div>
            </div></div>
          </div>
          <div class="vs-pane">
            <p class="stat">pieces · <b data-piececount></b> separate SVG files, pulled apart</p>
            <div class="vs-wrap"><div class="vs-stage" data-result></div></div>
          </div>
        </div>
        <div class="vs-actions">
          <label class="field">overlap (user units) <input type="number" data-overlap min="0" step="any"></label>
          <label class="field">separation <input type="range" data-gap min="0" max="80"></label>
          <label class="vs-check"><input type="checkbox" data-crop> crop each file to its piece</label>
          <label class="field" title="What to do with the parts of the picture a piece does not show. Removing only touches what it can remove without changing how the piece looks.">hidden parts
            <select data-reduce>
              <option value="">keep, hidden by the clip</option>
              <option value="prune">prune: remove elements outside</option>
              <option value="cut">cut: remove, and trim shapes at straight cuts</option>
            </select>
          </label>
          <label class="field" title="How far past a cut a trimmed shape still reaches, in user units. Empty uses 0.5% of the diagonal.">cut margin <input type="number" data-margin min="0" step="any"></label>
          <label class="field" title="Sampling grid along the longer side, used only when a cut has more than two points. Empty: 96 here, 256 in downloads.">resolution <input type="number" data-res min="8" max="2048" step="8" placeholder="256"></label>
          <label class="vs-check" title="Draw the pieces without their clip, to see what is still in each file. Downloads keep the clip."><input type="checkbox" data-unclipped> show without clip</label>
          <span data-downloads class="vs-actions" style="margin:0 0 0 auto"></span>
        </div>
        <pre class="code error" data-err hidden></pre>
      </section>

      <section class="panel">
        <h3>Put back together</h3>
        <p class="hint">The piece files stacked in one frame over a bright background. Each piece antialiases its own edge, so the background can show through as a hairline along a cut; a little overlap hides it.</p>
        <div class="vs-actions"><label class="field">overlap <input type="range" data-seam min="0" max="4" step="0.25"> <span data-seamval></span></label></div>
        <div class="vs-wrap vs-seambg"><div class="vs-stage" data-joined></div></div>
      </section>

      <section class="panel">
        <h3>What <code>splitSvg()</code> returned</h3>
        <p class="hint">Each piece is named by one letter per cut: <code>a</code> is the right-hand side when travelling along the cut from its first point to its last, <code>b</code> the other. Combinations of sides that cover nothing are left out. <a href="https://opensource.johnhenry.me/svgvs/#pieces" target="_blank" rel="noopener">pieces docs ↗</a></p>
        <div class="grid-2">
          <div>
            <pre class="code" data-call></pre>
            <p class="stat">The same split from the command line:</p>
            <pre class="code" data-cli></pre>
            <p class="stat" data-how></p>
          </div>
          <div>
            <table class="vs-table" data-table></table>
            <p class="vs-proof" data-proof></p>
          </div>
        </div>
      </section>

      <section class="panel">
        <h3>What a piece looks like inside</h3>
        <p class="hint">The start of the first piece's file. Only the highlighted part was added: one <code>&lt;clipPath&gt;</code> per cut and one clipped <code>&lt;g&gt;</code> per cut around the content. Everything after it is your document, unchanged, unless <b>hidden parts</b> above is set to remove what the piece does not show.</p>
        <pre class="vs-inside" data-inside></pre>
      </section>

      <section class="panel">
        <h3>The code, in and out</h3>
        <p class="hint">The input is yours to edit: change it, paste your own, or open a file, then apply. Each piece tab shows the complete file that its download button saves. Your SVG is shown through <code>&lt;img&gt;</code>, where scripts do not run and linked files do not load; they are still kept in the pieces.</p>
        <div class="vs-actions" data-codetabs role="group" aria-label="which code to show"></div>
        <div data-code-in>
          <textarea class="code" data-own spellcheck="false" aria-label="Input SVG code"></textarea>
          <div class="vs-actions"><button class="btn primary" data-apply>apply</button><button class="btn" data-open>open SVG file…</button><span class="stat" data-in-size></span></div>
        </div>
        <div data-code-out hidden>
          <textarea class="code" data-out readonly spellcheck="false" aria-label="Output SVG code for the selected piece"></textarea>
          <div class="vs-actions"><button class="btn" data-copy-out>copy code</button><span class="stat" data-out-size></span></div>
        </div>
      </section>`;
    host.append(root);

    const $ = <T extends HTMLElement = HTMLElement>(sel: string) => root.querySelector(sel) as T;
    const stage = $('[data-stage]'), result = $('[data-result]');
    const overlay = root.querySelector('[data-overlay]') as SVGSVGElement;
    const handleBox = $('[data-handles]'), badgeBox = $('[data-badges]'), dlBox = $('[data-downloads]');
    const srcImg = $<HTMLImageElement>('[data-src]');
    const errBox = $('[data-err]');
    const overlapIn = $<HTMLInputElement>('[data-overlap]'), gapIn = $<HTMLInputElement>('[data-gap]'), cropIn = $<HTMLInputElement>('[data-crop]');
    const reduceIn = $<HTMLSelectElement>('[data-reduce]');
    const marginIn = $<HTMLInputElement>('[data-margin]'), resIn = $<HTMLInputElement>('[data-res]');
    const unclippedIn = $<HTMLInputElement>('[data-unclipped]'), seamIn = $<HTMLInputElement>('[data-seam]');
    const joined = $('[data-joined]');

    let text = ART[st.art].svg;
    let custom = false;
    let canvas: Canvas = getCanvas(text);
    let preview = toPreview(text);
    let cuts: CutState[] = [];
    let sel = 0;
    let pieces: Piece[] = [];
    let frame = 0;
    let drag: { ci: number; pi: number } | null = null;
    let codeTab: 'in' | number = 'in';
    let sourceName = '';
    const ownIn = $<HTMLTextAreaElement>('[data-own]'), outBox = $<HTMLTextAreaElement>('[data-out]');
    const size = (t: string) => `${t.length.toLocaleString('en')} characters`;

    function showCode() {
      if (codeTab !== 'in' && codeTab >= pieces.length) codeTab = 'in';
      const tabs = ['in' as const, ...pieces.map((_, i) => i)];
      $('[data-codetabs]').innerHTML = tabs.map((t) =>
        `<button class="btn" data-code="${t}" aria-pressed="${t === codeTab}">${t === 'in' ? `input${sourceName ? ` · ${esc(sourceName)}` : ''}` : `piece ${t + 1}`}</button>`).join('');
      $('[data-code-in]').hidden = codeTab !== 'in';
      $('[data-code-out]').hidden = codeTab === 'in';
      $('[data-in-size]').textContent = size(text);
      if (codeTab === 'in') return;
      try {
        const out = splitSvg(text, cuts, options()).pieces[codeTab];
        outBox.value = out ? out.svg : '';
        $('[data-out-size]').textContent = out ? `${size(out.svg)} · key ${out.key}` : '';
      } catch (e) {
        outBox.value = '';
        $('[data-out-size]').textContent = String((e as Error).message ?? e);
      }
    }
    async function openFile(file: File | null | undefined) {
      if (!file) return;
      try {
        const svg = await file.text();
        sel = 0;
        sourceName = file.name;
        setDocument(svg, true);
        fail(null);
      } catch (e) {
        fail(`Could not load ${file.name}: ${(e as Error).message}`);
      }
    }
    const urls = new Set<string>();

    const blobUrl = (svg: string) => {
      const u = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      urls.add(u);
      return u;
    };
    const setImage = (img: HTMLImageElement, svg: string) => {
      const old = img.dataset.url;
      const next = blobUrl(svg);
      img.dataset.url = next;
      if (old) {
        const done = () => { URL.revokeObjectURL(old); urls.delete(old); };
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
      }
      img.src = next;
    };
    const pool = (box: Element, count: number, make: () => Element) => {
      while (box.children.length < count) box.append(make());
      while (box.children.length > count) box.lastElementChild!.remove();
      return box.children;
    };
    const fail = (message: string | null) => {
      errBox.hidden = !message;
      errBox.textContent = message ?? '';
    };

    const validCuts = (v: unknown): CutState[] => {
      if (!Array.isArray(v)) return [];
      const out: CutState[] = [];
      for (const c of v) {
        const pts = Array.isArray(c?.points) ? (c.points as unknown[]).filter((p): p is Pt => Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number' && isFinite(n))) : [];
        if (pts.length >= 2) out.push({ points: pts.map((p): Pt => [p[0], p[1]]), smooth: c.smooth !== false });
      }
      return out.slice(0, MAX_CUTS);
    };

    const round = (v: number) => {
      const d = Math.max(0, 3 - Math.floor(Math.log10(Math.max(canvas.width, canvas.height))));
      return +v.toFixed(Math.min(d, 6));
    };
    const pctX = (x: number) => ((x - canvas.x) / canvas.width) * 100 + '%';
    const pctY = (y: number) => ((y - canvas.y) / canvas.height) * 100 + '%';
    const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
    const same = (p?: Pt, q?: Pt) => !!p && !!q && p[0] === q[0] && p[1] === q[1];
    const resolution = () => (+resIn.value >= 8 ? Math.min(2048, Math.round(+resIn.value)) : 0);
    const margin = () => (reduceIn.value === 'cut' && marginIn.value !== '' && +marginIn.value >= 0 ? +marginIn.value : null);
    const options = () => ({
      overlap: Math.max(0, +overlapIn.value || 0), crop: cropIn.checked, prune: reduceIn.value === 'prune', cut: reduceIn.value === 'cut',
      ...(margin() === null ? {} : { cutMargin: margin()! }),
      ...(resolution() ? { resolution: resolution() } : {}),
    });
    /** Drop the clip from the wrapper groups svgvs added, leaving any clip-path of the document's own. */
    const unclip = (svg: string) => svg.replace(wrapperStart(cuts.length), (_m, clips: string, groups: string) => clips + groups.replace(/ clip-path="[^"]*"/g, ''));
    const download = (svg: string, i: number) => {
      const a = document.createElement('a');
      a.href = blobUrl(svg);
      a.download = `${sourceName.replace(/\.svg$/i, '') || 'svgvs'}-${i + 1}.svg`;
      a.click();
    };

    const save = () => {
      st.cuts = cuts.map((c) => ({ points: c.points.map((p): Pt => [round(p[0]), round(p[1])]), smooth: c.smooth }));
      st.sel = sel;
      st.overlap = options().overlap;
      st.crop = cropIn.checked;
      st.reduce = reduceIn.value;
      st.gap = +gapIn.value;
      st.margin = marginIn.value;
      st.res = resolution();
      st.unclipped = unclippedIn.checked;
      // Cuts are in the artwork's own units, so they only deep-link for the built-in artwork.
      writeState(custom ? { art: st.art } : st, { ...defaults, cuts: PRESETS.halves.cuts(getCanvas(ART[st.art].svg)) });
    };

    function setDocument(svg: string, isCustom: boolean, initial?: CutState[]) {
      const c = getCanvas(svg); // throws on something that is not an SVG document
      const p = toPreview(svg);
      text = svg; custom = isCustom; canvas = c; preview = p;
      if (!isCustom) sourceName = '';
      ownIn.value = svg;
      cuts = initial && initial.length ? initial : PRESETS.halves.cuts(canvas);
      sel = clamp(sel, 0, cuts.length - 1);
      for (const el of [stage, result, joined]) el.style.setProperty('--ar', String(canvas.width / canvas.height));
      overlay.setAttribute('viewBox', [canvas.x, canvas.y, canvas.width, canvas.height].join(' '));
      setImage(srcImg, preview);
      root.querySelectorAll<HTMLButtonElement>('[data-art] button').forEach((b) => b.setAttribute('aria-pressed', String(!custom && b.dataset.id === st.art)));
      render();
    }

    function layoutPieces() {
      const gap = +gapIn.value / 2;
      const cx = canvas.x + canvas.width / 2, cy = canvas.y + canvas.height / 2;
      pieces.forEach((p, i) => {
        const dx = p.centroid.x - cx, dy = p.centroid.y - cy;
        const len = Math.hypot(dx, dy);
        const img = result.children[i] as HTMLElement | undefined;
        const badge = badgeBox.children[i] as HTMLElement | undefined;
        if (img) img.style.transform = len > 1e-6 * Math.hypot(canvas.width, canvas.height) ? `translate(${(dx / len) * gap}px,${(dy / len) * gap}px)` : '';
        if (badge) { badge.style.left = pctX(p.centroid.x); badge.style.top = pctY(p.centroid.y); }
      });
    }

    function render() {
      const desc = describeCuts(canvas, cuts);
      overlay.innerHTML = desc.map((d, i) => `<path class="under" d="${d.d}"/><path class="over${i === sel ? ' sel' : ''}" d="${d.d}"/>`).join('');
      const items: { kind: 'pt' | 'mid'; ci: number; i: number; p: Pt }[] = [];
      cuts.forEach((cut, ci) => cut.points.forEach((p, pi) => items.push({ kind: 'pt', ci, i: pi, p })));
      desc[sel].mids.forEach((p, si) => items.push({ kind: 'mid', ci: sel, i: si, p }));
      const els = pool(handleBox, items.length, () => Object.assign(document.createElement('button'), { type: 'button' }));
      items.forEach((it, k) => {
        const el = els[k] as HTMLButtonElement;
        el.className = `vs-handle ${it.kind}${it.ci === sel ? ' sel' : ''}`;
        el.dataset.kind = it.kind; el.dataset.ci = String(it.ci); el.dataset.i = String(it.i);
        el.style.left = pctX(it.p[0]); el.style.top = pctY(it.p[1]);
        el.textContent = it.kind === 'mid' ? '+' : '';
        el.setAttribute('aria-label', it.kind === 'mid'
          ? `Add a point to cut ${it.ci + 1} here`
          : `Cut ${it.ci + 1}, point ${it.i + 1}. Drag or use the arrow keys to move; Delete removes it.`);
      });
      $('[data-cutcount]').textContent = `${cuts.length} ${cuts.length === 1 ? 'cut' : 'cuts'}, cut ${sel + 1} selected`;
      $<HTMLButtonElement>('[data-remove]').disabled = cuts.length < 2;
      const smoothBtn = $<HTMLButtonElement>('[data-smooth]');
      smoothBtn.setAttribute('aria-pressed', String(cuts[sel].smooth));
      smoothBtn.disabled = cuts[sel].points.length < 3;
      layoutPieces();
      save();
      if (!frame) frame = requestAnimationFrame(update);
    }

    function update() {
      frame = 0;
      const opts = options();
      marginIn.disabled = !opts.cut;
      marginIn.placeholder = String(round(Math.hypot(canvas.width, canvas.height) / 200));
      seamIn.value = String(opts.overlap);
      $('[data-seamval]').textContent = `${opts.overlap} user units`;
      let r;
      try {
        r = splitSvg(preview, cuts, { ...opts, crop: false, resolution: resolution() || 96 });
      } catch (e) {
        fail(String((e as Error).message ?? e));
        return;
      }
      fail(null);
      pieces = r.pieces;
      const n = pieces.length;
      const imgs = pool(result, n, () => document.createElement('img'));
      const badges = pool(badgeBox, n, () => Object.assign(document.createElement('span'), { className: 'vs-badge' }));
      pieces.forEach((p, i) => {
        setImage(imgs[i] as HTMLImageElement, unclippedIn.checked ? unclip(p.svg) : p.svg);
        (imgs[i] as HTMLImageElement).alt = `Piece ${i + 1}`;
        badges[i].textContent = String(i + 1);
      });
      layoutPieces();
      const stacked = pool(joined, n, () => Object.assign(document.createElement('img'), { alt: '' }));
      pieces.forEach((p, i) => setImage(stacked[i] as HTMLImageElement, p.svg));
      $('[data-piececount]').textContent = String(n);
      showCode();
      if (dlBox.dataset.count !== String(n)) {
        dlBox.dataset.count = String(n);
        dlBox.innerHTML = pieces.map((_, i) => `<button class="btn" data-piece="${i}">download ${i + 1}</button>`).join('')
          + (n > 1 ? '<button class="btn primary" data-all title="Your browser may ask to allow several downloads">download all</button>' : '');
      }

      const shown = cuts.map((c) => (c.points.length === 2
        ? `  { x1: ${round(c.points[0][0])}, y1: ${round(c.points[0][1])}, x2: ${round(c.points[1][0])}, y2: ${round(c.points[1][1])} },`
        : `  { points: [${c.points.map((p) => `[${round(p[0])}, ${round(p[1])}]`).join(', ')}]${c.smooth ? '' : ', smooth: false'} },`));
      const o = [opts.overlap ? `overlap: ${opts.overlap}` : '', opts.crop ? 'crop: true' : '', opts.prune ? 'prune: true' : '', opts.cut ? 'cut: true' : '',
        margin() === null ? '' : `cutMargin: ${margin()}`, resolution() ? `resolution: ${resolution()}` : ''].filter(Boolean).join(', ');
      const pair = (p: Pt) => `${round(p[0])},${round(p[1])}`;
      const file = sourceName && /^[\w.-]+$/.test(sourceName) ? sourceName : 'poster.svg';
      const flags = [
        ...cuts.map((c) => (c.points.length === 2
          ? `--line ${c.points.map(pair).join(',')}`
          : `${c.smooth ? '--curve' : '--polyline'} "${c.points.map(pair).join(' ')}"`)),
        opts.overlap ? `--overlap ${opts.overlap}` : '', opts.crop ? '--crop' : '', opts.prune ? '--prune' : '', opts.cut ? '--cut' : '',
        margin() === null ? '' : `--cut-margin ${margin()}`,
      ].filter(Boolean);
      $('[data-cli]').textContent = `npx @johnhenry/svgvs ${file} ${flags.join(' ')}${resolution() ? '\n# the command line has no resolution option: it uses 256' : ''}`;
      $('[data-call]').textContent = `splitSvg(svgText, [\n${shown.join('\n')}\n]${o ? `, { ${o} }` : ''})`;
      const exact = cuts.every((c) => c.points.length === 2);
      $('[data-how]').innerHTML = exact
        ? 'Every cut is a straight line, so the pieces and their bounds are <b>exact</b>.'
        : `A cut has more than two points, so the pieces are found by <b>sampling</b> a grid (this preview uses <code>resolution: ${resolution() || 96}</code>; downloads use ${resolution() ? 'the same' : 'the default 256'}). A piece narrower than one grid cell can be missed.`;
      const reducing = opts.prune || opts.cut;
      $('[data-table]').innerHTML = `<tr><th>#</th><th>key</th><th>share of canvas</th><th>bounds (x, y, w, h)</th>${reducing ? '<th>removed</th><th>trimmed</th>' : ''}</tr>` + pieces.map((p, i) =>
        `<tr><td>${i + 1}</td><td>${p.key}</td><td>${(p.area * 100).toFixed(1)}%</td><td>${[p.bounds.x, p.bounds.y, p.bounds.width, p.bounds.height].map(round).join(', ')}</td>${reducing ? `<td>${p.removed ?? 0}</td><td>${p.trimmed ?? 0}</td>` : ''}</tr>`).join('');

      // The claim, checked on the real output for the document as loaded (not the preview copy).
      const clipped = splitSvg(text, cuts, { overlap: opts.overlap, resolution: 96 }).pieces;
      const reducedRun = reducing ? splitSvg(text, cuts, { ...opts, crop: false, resolution: resolution() || 96 }) : null;
      const real = clipped;
      const checks = real.map((p) => addedNamespaces(p.svg, text, cuts.length));
      const untouched = real.length > 0 && checks.every((c) => c !== null);
      const namespaces = checks[0] ?? [];
      const added = real.length ? real[0].svg.length - text.length : 0;
      const total = (list: Piece[]) => list.reduce((t, p) => t + p.svg.length, 0);
      const sum = (key: 'removed' | 'trimmed') => reducedRun!.pieces.reduce((t, p) => t + (p[key] ?? 0), 0);
      $('[data-proof]').innerHTML = reducedRun && reducedRun.reduced && !reducedRun.reduced.applied
        ? `<b data-reduced="no">Not reduced:</b> ${esc(reducedRun.reduced.reason ?? '')}. The pieces are clipped only.`
        : reducedRun
          ? `<b data-reduced="yes">Reduced:</b> ${sum('removed')} elements removed and ${sum('trimmed')} trimmed across the ${reducedRun.pieces.length} pieces. The files are ${Math.round((100 * total(reducedRun.pieces)) / total(clipped))}% of the size they would be clipped only${total(reducedRun.pieces) > total(clipped) ? ' (a trimmed shape is a path, which can take more text than the shape it replaces)' : ''}. What is kept is still your text, and the clip is still there.`
          : untouched
          ? `<b data-untouched="yes">Untouched:</b> with the wrapper removed, all ${real.length} pieces equal the original, character for character${namespaces.length ? `, apart from <code>${namespaces.join('</code> and <code>')}</code>, which svgvs added to the root tag so that each file opens on its own` : ''}. Each file is the original plus ${added.toLocaleString('en')} characters.`
          : '<b data-untouched="no">Changed:</b> a piece differs from the original beyond the wrapper. That is a bug; please report it.';
      const inside = reducedRun ? reducedRun.pieces : real;
      if (inside.length) {
        const s = inside[0].svg;
        const from = s.indexOf('<clipPath');
        const wrapper = from < 0 ? null : /^(?:<clipPath id="[^"]*">[\s\S]*?<\/clipPath>)+(?:<(?:linear|radial)Gradient [^>]*\/>)*(?:<g clip-path="url\(#[^)]*\)"(?: data-split-piece="\w+")?>)+/.exec(s.slice(from));
        const to = wrapper ? from + wrapper[0].length : -1;
        const short = (t: string) => t.replace(/ d="([^"]{60})[^"]*"/g, ' d="$1…"');
        $('[data-inside]').innerHTML = wrapper
          ? `${esc(s.slice(Math.max(0, from - 200), from))}<mark>${esc(short(wrapper[0]))}</mark>${esc(s.slice(to, to + 260))}…`
          : esc(s.slice(0, 600));
      }
    }

    // ---- Editing ----
    const toUser = (e: PointerEvent): Pt => {
      const r = stage.getBoundingClientRect();
      return [
        clamp(canvas.x + ((e.clientX - r.left) / r.width) * canvas.width, canvas.x, canvas.x + canvas.width),
        clamp(canvas.y + ((e.clientY - r.top) / r.height) * canvas.height, canvas.y, canvas.y + canvas.height),
      ];
    };
    const movePoint = (ci: number, pi: number, p: Pt, snap = false) => {
      const pts = cuts[ci].points;
      if (snap) {
        const o = pts[pi > 0 ? pi - 1 : 1];
        const ang = Math.round(Math.atan2(p[1] - o[1], p[0] - o[0]) / (Math.PI / 12)) * (Math.PI / 12);
        const dist = Math.hypot(p[0] - o[0], p[1] - o[1]);
        p = [o[0] + Math.cos(ang) * dist, o[1] + Math.sin(ang) * dist];
      }
      if (same(p, pts[pi - 1]) || same(p, pts[pi + 1])) return;
      pts[pi] = p;
      render();
    };
    const removePoint = (ci: number, pi: number) => {
      const pts = cuts[ci].points;
      if (pts.length <= 2) return;
      pts.splice(pi, 1);
      if (same(pts[pi - 1], pts[pi])) pts.splice(pi, 1);
      render();
    };
    const info = (t: EventTarget | null) => {
      const el = (t as Element | null)?.closest?.('.vs-handle') as HTMLElement | null;
      return el ? { el, kind: el.dataset.kind, ci: +el.dataset.ci!, i: +el.dataset.i! } : null;
    };
    const insertAt = (h: NonNullable<ReturnType<typeof info>>) => {
      const x = canvas.x + (parseFloat(h.el.style.left) / 100) * canvas.width;
      const y = canvas.y + (parseFloat(h.el.style.top) / 100) * canvas.height;
      cuts[h.ci].points.splice(h.i + 1, 0, [x, y]);
      return h.i + 1;
    };
    const endDrag = () => { drag = null; };

    on(handleBox, 'pointerdown', (e: PointerEvent) => {
      const h = info(e.target);
      if (!h || e.button !== 0) return;
      e.stopPropagation();
      const pi = h.kind === 'mid' ? insertAt(h) : h.i;
      sel = h.ci;
      drag = { ci: h.ci, pi };
      render();
    });
    on(document, 'pointermove', (e: PointerEvent) => {
      if (!drag) return;
      if (e.buttons === 0) { endDrag(); return; }
      movePoint(drag.ci, drag.pi, toUser(e), e.shiftKey);
    });
    on(document, 'pointerup', endDrag);
    on(document, 'pointercancel', endDrag);
    on(handleBox, 'click', (e: MouseEvent) => {
      const h = info(e.target);
      if (h && h.kind === 'mid' && e.detail === 0) { insertAt(h); sel = h.ci; render(); }
    });
    on(handleBox, 'dblclick', (e: MouseEvent) => {
      const h = info(e.target);
      if (h && h.kind === 'pt') removePoint(h.ci, h.i);
    });
    on(handleBox, 'keydown', (e: KeyboardEvent) => {
      const h = info(e.target);
      if (!h || h.kind !== 'pt') return;
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removePoint(h.ci, h.i); return; }
      const dir = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, Pt>)[e.key];
      if (!dir) return;
      e.preventDefault();
      const step = (e.shiftKey ? 0.1 : 0.01) * Math.max(canvas.width, canvas.height);
      const p = cuts[h.ci].points[h.i];
      sel = h.ci;
      movePoint(h.ci, h.i, [clamp(p[0] + dir[0] * step, canvas.x, canvas.x + canvas.width), clamp(p[1] + dir[1] * step, canvas.y, canvas.y + canvas.height)]);
    });

    let drawing: { start: Pt; moved: boolean } | null = null;
    on(stage, 'pointerdown', (e: PointerEvent) => {
      if (e.button !== 0) return;
      drawing = { start: toUser(e), moved: false };
      stage.setPointerCapture(e.pointerId);
    });
    on(stage, 'pointermove', (e: PointerEvent) => {
      if (!drawing || !stage.hasPointerCapture(e.pointerId)) return;
      const p = toUser(e), s = drawing.start;
      const r = stage.getBoundingClientRect();
      if (Math.hypot(p[0] - s[0], p[1] - s[1]) * (r.width / canvas.width) < 4) return;
      if (!drawing.moved) { drawing.moved = true; cuts[sel].points = [s, p]; }
      movePoint(sel, 1, p, e.shiftKey);
    });
    on(stage, 'lostpointercapture', () => { drawing = null; });

    // ---- Controls ----
    $('[data-art]').innerHTML = Object.entries(ART).map(([id, a]) => `<button class="btn" data-id="${id}" aria-pressed="false">${a.label}</button>`).join('');
    $('[data-presets]').innerHTML = Object.entries(PRESETS).map(([id, p]) => `<button class="btn" data-preset="${id}">${p.label}</button>`).join('');
    on(root, 'click', (e: MouseEvent) => {
      const t = (e.target as Element).closest('button') as HTMLButtonElement | null;
      if (!t) return;
      if (t.dataset.id && t.dataset.id in ART) { st.art = t.dataset.id; sel = 0; setDocument(ART[st.art].svg, false); }
      else if (t.dataset.preset && t.dataset.preset in PRESETS) { cuts = PRESETS[t.dataset.preset].cuts(canvas); sel = 0; render(); }
      else if (t.dataset.code !== undefined) { codeTab = t.dataset.code === 'in' ? 'in' : +t.dataset.code; showCode(); }
      else if (t.dataset.open !== undefined) $<HTMLInputElement>('[data-file]').click();
      else if (t.dataset.piece !== undefined) {
        const out = splitSvg(text, cuts, options()).pieces[+t.dataset.piece];
        if (out) download(out.svg, +t.dataset.piece);
      }
      else if (t.dataset.all !== undefined) splitSvg(text, cuts, options()).pieces.forEach((p, i) => download(p.svg, i));
      else if (t.dataset.grid !== undefined) {
        const n = (sel_: string) => clamp(Math.round(+$<HTMLInputElement>(sel_).value) || 1, 1, 6);
        const cols = n('[data-cols]'), rows = n('[data-rows]');
        if (cols === 1 && rows === 1) return;
        cuts = gridCuts(canvas, cols, rows);
        sel = 0;
        render();
      }
    });
    on($('[data-add]'), 'click', () => {
      if (cuts.length >= MAX_CUTS) return;
      const pts = cuts[sel].points;
      const a = pts[0], b = pts[pts.length - 1];
      const vertical = Math.abs(b[1] - a[1]) >= Math.abs(b[0] - a[0]);
      const f = cuts.length < 2 ? 0.5 : [0.5, 0.33, 0.67, 0.25, 0.75][cuts.length % 5];
      const r = canvas.x + canvas.width, btm = canvas.y + canvas.height;
      cuts.push(vertical
        ? { points: [[r, canvas.y + canvas.height * f], [canvas.x, canvas.y + canvas.height * f]], smooth: true }
        : { points: [[canvas.x + canvas.width * f, canvas.y], [canvas.x + canvas.width * f, btm]], smooth: true });
      sel = cuts.length - 1;
      render();
    });
    on($('[data-remove]'), 'click', () => {
      if (cuts.length < 2) return;
      cuts.splice(sel, 1);
      sel = Math.min(sel, cuts.length - 1);
      render();
    });
    on($('[data-smooth]'), 'click', () => { cuts[sel].smooth = !cuts[sel].smooth; render(); });
    on(overlapIn, 'input', render);
    on(cropIn, 'change', render);
    on(reduceIn, 'change', render);
    on(marginIn, 'input', render);
    on(resIn, 'change', render);
    on(unclippedIn, 'change', render);
    on(seamIn, 'input', () => { overlapIn.value = seamIn.value; render(); });
    on(gapIn, 'input', () => { layoutPieces(); save(); });
    on($('[data-copy]'), 'click', async (e: MouseEvent) => {
      const b = e.currentTarget as HTMLButtonElement; // read before the await: currentTarget is null afterwards
      await copyLink();
      b.textContent = 'copied';
      setTimeout(() => { b.textContent = 'copy link'; }, 1200);
    });
    on($('[data-apply]'), 'click', () => {
      const own = ownIn.value.trim();
      if (!own) return;
      try { sel = 0; sourceName = ''; setDocument(own, true); } catch (e) { fail(`Could not load that: ${(e as Error).message}`); }
    });
    on($('[data-file]'), 'change', (e: Event) => {
      const input = e.target as HTMLInputElement;
      void openFile(input.files?.[0]);
      input.value = ''; // so choosing the same file again still fires
    });
    on(root, 'dragover', (e: DragEvent) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); });
    on(root, 'drop', (e: DragEvent) => {
      const file = e.dataTransfer?.files?.[0];
      if (!file) return;
      e.preventDefault();
      void openFile(file);
    });
    on($('[data-copy-out]'), 'click', async (e: MouseEvent) => {
      const b = e.currentTarget as HTMLButtonElement;
      try { await navigator.clipboard.writeText(outBox.value); b.textContent = 'copied'; } catch { outBox.select(); b.textContent = 'selected: press copy'; }
      setTimeout(() => { b.textContent = 'copy code'; }, 1400);
    });
    on(srcImg, 'error', () => fail('The browser could not render this SVG. It may not be well-formed XML.'));

    overlapIn.value = String(Math.max(0, +st.overlap || 0));
    gapIn.value = String(clamp(+st.gap || 0, 0, 80));
    cropIn.checked = st.crop === true;
    reduceIn.value = st.reduce === 'prune' || st.reduce === 'cut' ? st.reduce : '';
    marginIn.value = st.margin !== '' && +st.margin >= 0 ? st.margin : '';
    resIn.value = +st.res >= 8 ? String(Math.min(2048, st.res)) : '';
    unclippedIn.checked = st.unclipped === true;
    sel = Math.max(0, Math.floor(+st.sel || 0));
    try {
      setDocument(text, false, validCuts(st.cuts));
    } catch (e) {
      fail(String((e as Error).message ?? e));
    }

    return () => {
      for (const off of offs) { try { off(); } catch {} }
      if (frame) cancelAnimationFrame(frame);
      for (const u of urls) URL.revokeObjectURL(u);
      root.remove();
    };
  },
};

export default playground;
