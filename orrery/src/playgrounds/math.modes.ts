/* Statistics and Graphs modes of the Math Observatory. */
import { Distributions, Graph, MonteCarlo, Regression, seed, type ContinuousDistribution, type DiscreteDistribution } from '@johnhenry/math';

export interface MathMode {
  el: HTMLElement;
  activate(): void;
  deactivate(): void;
  destroy(): void;
}

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const fmt = (n: number, d = 4) => (Number.isFinite(n) ? String(+n.toFixed(d)) : String(n));
const W = 640, H = 400, PAD = 36;

function stage(side: string): HTMLElement {
  const el = document.createElement('div');
  el.className = 'mo-stage';
  el.innerHTML = `<div class="mo-view"><svg class="mo-chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img"></svg></div><div class="mo-side">${side}</div>`;
  return el;
}

/** Axes plus data-to-SVG scales for a chart. */
function frame(x0: number, x1: number, y0: number, y1: number) {
  const X = (x: number) => PAD + ((x - x0) / (x1 - x0 || 1)) * (W - 2 * PAD);
  const Y = (y: number) => H - PAD - ((y - y0) / (y1 - y0 || 1)) * (H - 2 * PAD);
  const axes = `<path class="mo-axis" d="M${PAD} ${PAD}V${H - PAD}H${W - PAD}"/>`
    + `<text x="${PAD}" y="${H - 14}">${fmt(x0, 2)}</text><text x="${W - PAD}" y="${H - 14}" text-anchor="end">${fmt(x1, 2)}</text>`
    + `<text x="${PAD - 4}" y="${PAD - 8}">${fmt(y1, 2)}</text>`;
  return { X, Y, axes };
}

const line = (pts: [number, number][], color: string) =>
  `<path fill="none" stroke="${color}" stroke-width="2" d="${pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')}"/>`;

/* =============================================================== STATISTICS */

interface Param { label: string; min: number; max: number; step: number; value: number }
type Dist =
  | { name: string; params: Param[]; discrete: false; make: (p: number[]) => ContinuousDistribution; range: (p: number[]) => [number, number] }
  | { name: string; params: Param[]; discrete: true; make: (p: number[]) => DiscreteDistribution; range: (p: number[]) => [number, number] };

const DISTS: Dist[] = [
  { name: 'normal', discrete: false, params: [{ label: 'mean', min: -3, max: 3, step: 0.1, value: 0 }, { label: 'sd', min: 0.2, max: 3, step: 0.1, value: 1 }], make: ([m, s]) => Distributions.normal(m, s), range: ([m, s]) => [m - 4 * s, m + 4 * s] },
  { name: 'exponential', discrete: false, params: [{ label: 'rate', min: 0.2, max: 3, step: 0.1, value: 1 }], make: ([r]) => Distributions.exponential(r), range: ([r]) => [0, 6 / r] },
  { name: 'studentT', discrete: false, params: [{ label: 'df', min: 1, max: 30, step: 1, value: 3 }], make: ([d]) => Distributions.studentT(d), range: () => [-6, 6] },
  { name: 'chiSquare', discrete: false, params: [{ label: 'df', min: 2, max: 20, step: 1, value: 4 }], make: ([d]) => Distributions.chiSquare(d), range: ([d]) => [0, d + 5 * Math.sqrt(2 * d)] },
  { name: 'binomial', discrete: true, params: [{ label: 'n', min: 1, max: 60, step: 1, value: 20 }, { label: 'p', min: 0.05, max: 0.95, step: 0.05, value: 0.5 }], make: ([n, p]) => Distributions.binomial(n, p), range: ([n]) => [0, n] },
  { name: 'poisson', discrete: true, params: [{ label: 'lambda', min: 0.5, max: 20, step: 0.5, value: 4 }], make: ([l]) => Distributions.poisson(l), range: ([l]) => [0, Math.ceil(l + 5 * Math.sqrt(l))] },
];

export function statsMode(): MathMode {
  const el = stage(`
    <div class="panel">
      <h3>Statistics</h3>
      <div class="mo-row" data-view>
        <button class="btn on" data-v="dist">distributions</button>
        <button class="btn" data-v="fit">curve fit</button>
        <button class="btn" data-v="pi">Monte Carlo π</button>
      </div>
    </div>
    <div class="panel" data-controls></div>
    <div class="panel"><h3>Results</h3><div class="mo-kv" data-out></div></div>
    <div class="panel mo-how"><h3>The call</h3><pre class="code" data-code></pre></div>`);
  const svg = el.querySelector('svg')!;
  const controls = el.querySelector<HTMLElement>('[data-controls]')!;
  const out = el.querySelector<HTMLElement>('[data-out]')!;
  const code = el.querySelector<HTMLElement>('[data-code]')!;
  const kv = (rows: [string, string][]) => { out.innerHTML = rows.map(([k, v]) => `<span>${esc(k)}</span><span>${esc(v)}</span>`).join(''); };

  let dist = 0;
  let params = DISTS[0].params.map(p => p.value);
  let noise = 7;
  let darts = 2000;

  function drawDist() {
    const d = DISTS[dist];
    const [x0, x1] = d.range(params);
    let body = '';
    let top = 0;
    const xs: number[] = d.discrete ? Array.from({ length: x1 - x0 + 1 }, (_, i) => x0 + i) : Array.from({ length: 241 }, (_, i) => x0 + ((x1 - x0) * i) / 240);
    const dd = d.make(params);
    const ys = xs.map(x => ('pmf' in dd ? dd.pmf(x) : dd.pdf(x)));
    for (const y of ys) if (Number.isFinite(y)) top = Math.max(top, y);
    const { X, Y, axes } = frame(x0, x1, 0, top * 1.1);
    const cdf = frame(x0, x1, 0, 1.05);
    body += axes;
    body += d.discrete
      ? xs.map((x, i) => `<path stroke="var(--accent)" stroke-width="5" d="M${X(x).toFixed(1)} ${Y(0)}V${Y(ys[i]).toFixed(1)}"/>`).join('')
      : line(xs.map((x, i) => [X(x), Y(Math.min(ys[i], top))]), 'var(--accent)');
    body += line(xs.map(x => [cdf.X(x), cdf.Y(dd.cdf(x))]), '#4cc9f0');
    body += `<text x="${W - PAD}" y="${PAD - 8}" text-anchor="end">blue: cdf (0 to 1)</text>`;
    svg.innerHTML = body;
    svg.setAttribute('aria-label', `${d.name} ${d.discrete ? 'probability mass' : 'density'} and cumulative distribution`);
    kv([['mean', fmt(dd.mean())], ['variance', fmt(dd.variance())], ['std', fmt(dd.std())], ['ppf(0.95)', fmt(dd.ppf(0.95))]]);
    code.textContent = `const d = Distributions.${d.name}(${params.join(', ')});\nd.${d.discrete ? 'pmf(k)' : 'pdf(x)'}; d.cdf(x); d.ppf(0.95);`;
  }

  function drawFit() {
    const rng = seed(noise);
    const xs = Array.from({ length: 30 }, (_, i) => (i * 5) / 29);
    const ys = xs.map(x => 2.5 * Math.exp(-0.7 * x) + 0.5 + rng.nextNormal(0, 0.08));
    const model = (x: number, [a, b, c]: number[]) => a * Math.exp(-b * x) + c;
    const fit = Regression.curveFit(model, xs, ys, [1, 1, 0]);
    const { X, Y, axes } = frame(0, 5, 0, Math.max(...ys) * 1.1);
    svg.innerHTML = axes
      + xs.map((x, i) => `<circle cx="${X(x).toFixed(1)}" cy="${Y(ys[i]).toFixed(1)}" r="3.5" fill="#f5a524"/>`).join('')
      + line(Array.from({ length: 121 }, (_, i) => { const x = i / 24; return [X(x), Y(model(x, fit.params))]; }), 'var(--accent)');
    svg.setAttribute('aria-label', 'noisy samples and the fitted exponential decay');
    kv([['a, b, c', fit.params.map(p => fmt(p)).join(', ')], ['true values', '2.5, 0.7, 0.5'], ['std errors', fit.standardErrors.map(p => fmt(p)).join(', ')], ['R²', fmt(fit.rSquared, 5)], ['converged', String(fit.converged)]]);
    code.textContent = `const model = (x, [a, b, c]) => a * Math.exp(-b * x) + c;\nconst fit = Regression.curveFit(model, xs, ys, [1, 1, 0]);\n// noise: seed(${noise}).nextNormal(0, 0.08)`;
  }

  function drawPi() {
    const r = MonteCarlo.estimatePi(darts, seed(noise));
    // a square plot region, so the quarter circle stays round
    const side = H - 2 * PAD, left = (W - side) / 2;
    const X = (x: number) => left + x * side;
    const Y = (y: number) => H - PAD - y * side;
    const unit = (v: number) => (v + 1) / 2; // darts land in [-1, 1]²
    svg.innerHTML = `<rect class="mo-axis" x="${left}" y="${PAD}" width="${side}" height="${side}"/>`
      + r.points.map(({ x, y, inside }) => `<circle cx="${X(unit(x)).toFixed(1)}" cy="${Y(unit(y)).toFixed(1)}" r="1.6" fill="${inside ? 'var(--accent)' : '#4cc9f0'}"/>`).join('');
    svg.setAttribute('aria-label', 'random darts, coloured by whether they fall inside the circle');
    kv([['estimate', fmt(r.piEstimate)], ['error', fmt(Math.abs(r.piEstimate - Math.PI))], ['darts', String(r.n)]]);
    code.textContent = `const r = MonteCarlo.estimatePi(${darts}, seed(${noise}));\nr.piEstimate; r.points; r.convergence;`;
  }

  let view = 'dist';
  const draw = () => (view === 'dist' ? drawDist() : view === 'fit' ? drawFit() : drawPi());

  function buildControls() {
    if (view === 'dist') {
      controls.innerHTML = `<label class="field">distribution<select data-dist>${DISTS.map((d, i) => `<option value="${i}"${i === dist ? ' selected' : ''}>${d.name}</option>`).join('')}</select></label>`
        + DISTS[dist].params.map((p, i) => `<label class="field">${p.label} <span class="stat" data-pv="${i}">${params[i]}</span><input type="range" data-p="${i}" min="${p.min}" max="${p.max}" step="${p.step}" value="${params[i]}"></label>`).join('');
    } else if (view === 'fit') {
      controls.innerHTML = `<div class="mo-row"><button class="btn" data-noise>new noise</button></div>`;
    } else {
      controls.innerHTML = `<label class="field">darts <span class="stat" data-dv>${darts}</span><input type="range" data-darts min="100" max="5000" step="100" value="${darts}"></label><div class="mo-row"><button class="btn" data-noise>new seed</button></div>`;
    }
  }

  controls.addEventListener('input', e => {
    const t = e.target as HTMLInputElement;
    if (t.matches('[data-dist]')) { dist = +t.value; params = DISTS[dist].params.map(p => p.value); buildControls(); }
    else if (t.matches('[data-p]')) { params[+t.dataset.p!] = +t.value; controls.querySelector(`[data-pv="${t.dataset.p}"]`)!.textContent = t.value; }
    else if (t.matches('[data-darts]')) { darts = +t.value; controls.querySelector('[data-dv]')!.textContent = t.value; }
    draw();
  });
  controls.addEventListener('click', e => { if ((e.target as HTMLElement).closest('[data-noise]')) { noise++; draw(); } });
  el.querySelector('[data-view]')!.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b) return;
    view = b.dataset.v!;
    for (const x of el.querySelectorAll('[data-view] .btn')) x.classList.toggle('on', x === b);
    buildControls();
    draw();
  });
  buildControls();
  draw();
  return { el, activate() {}, deactivate() {}, destroy() {} };
}

/* =================================================================== GRAPHS */

const SAMPLE_EDGES = 'a b 4\na c 2\nb c 1\nc d 8\nb d 5\nd e 3\ne f 6\nf d 2\nc e 7';

export function graphsMode(): MathMode {
  const el = stage(`
    <div class="panel">
      <h3>Edges · from to weight</h3>
      <textarea class="mo-edges" data-edges rows="9" spellcheck="false"></textarea>
      <div class="mo-row" data-algo>
        <button class="btn on" data-a="mst">minimum spanning tree</button>
        <button class="btn" data-a="scc">strongly connected</button>
      </div>
    </div>
    <div class="panel"><h3>Results</h3><div class="mo-kv" data-out></div></div>
    <div class="panel mo-how"><h3>The call</h3><pre class="code" data-code></pre></div>`);
  const svg = el.querySelector('svg')!;
  const input = el.querySelector<HTMLTextAreaElement>('[data-edges]')!;
  const out = el.querySelector<HTMLElement>('[data-out]')!;
  const code = el.querySelector<HTMLElement>('[data-code]')!;
  let algo: 'mst' | 'scc' = 'mst';

  function draw() {
    const rows = input.value.split('\n').map(l => l.trim().split(/\s+/)).filter(r => r.length >= 2);
    const bad = rows.find(r => r.length > 2 && !Number.isFinite(+r[2]));
    if (bad || rows.length > 80) {
      out.innerHTML = `<span>error</span><span>${esc(bad ? `"${bad[2]}" is not a number` : 'keep it to 80 edges')}</span>`;
      svg.innerHTML = '';
      return;
    }
    const g = new Graph<string>(algo === 'scc');
    for (const [u, v, w] of rows) g.addEdge(u, v, w === undefined ? 1 : +w);
    const vs = g.vertices();
    const at = new Map(vs.map((v, i) => {
      const t = (2 * Math.PI * i) / vs.length - Math.PI / 2;
      return [v, [W / 2 + 250 * Math.cos(t), H / 2 + 160 * Math.sin(t)] as const];
    }));
    let chosen = new Set<string>();
    let group = new Map<string, number>();
    if (algo === 'mst') {
      const t = g.mst();
      chosen = new Set(t.edges.map(e => JSON.stringify([e.from, e.to, e.weight])));
      out.innerHTML = `<span>total weight</span><span>${fmt(t.totalWeight)}</span><span>edges kept</span><span>${t.edges.length} of ${g.edges().length}</span><span>components</span><span>${t.components}</span>`;
      code.textContent = 'const g = new Graph(false);\ng.addEdge(u, v, weight);\nconst { edges, totalWeight, components } = g.mst();';
    } else {
      const comps = g.scc();
      group = new Map(comps.flatMap((c, i) => c.map(v => [v, i] as const)));
      out.innerHTML = `<span>components</span><span>${comps.length}</span>` + comps.map((c, i) => `<span>#${i + 1}</span><span>${esc(c.join(', '))}</span>`).join('');
      code.textContent = 'const g = new Graph(true);\ng.addEdge(u, v, weight);\ng.scc(); // arrays of vertices\ng.condensation(); // the DAG between them';
    }
    const hue = (v: string) => `hsl(${((group.get(v) ?? 0) * 137) % 360} 70% 55%)`;
    let body = '';
    for (const e of g.edges()) {
      const [x0, y0] = at.get(e.from)!, [x1, y1] = at.get(e.to)!;
      const on = chosen.has(JSON.stringify([e.from, e.to, e.weight]));
      body += `<path stroke="${on ? 'var(--accent)' : 'rgba(255,255,255,.28)'}" stroke-width="${on ? 3.5 : 1.2}" d="M${x0} ${y0}L${x1} ${y1}"/>`;
      if (algo === 'scc') {
        const ang = Math.atan2(y1 - y0, x1 - x0), tx = x1 - 17 * Math.cos(ang), ty = y1 - 17 * Math.sin(ang);
        body += `<path fill="rgba(255,255,255,.7)" d="M${tx} ${ty}L${tx - 10 * Math.cos(ang - 0.4)} ${ty - 10 * Math.sin(ang - 0.4)}L${tx - 10 * Math.cos(ang + 0.4)} ${ty - 10 * Math.sin(ang + 0.4)}Z"/>`;
      } else {
        body += `<text x="${(x0 + x1) / 2}" y="${(y0 + y1) / 2 - 4}" text-anchor="middle">${fmt(e.weight, 2)}</text>`;
      }
    }
    for (const v of vs) {
      const [x, y] = at.get(v)!;
      body += `<circle cx="${x}" cy="${y}" r="15" fill="${algo === 'scc' ? hue(v) : '#1b1d33'}" stroke="rgba(255,255,255,.6)"/><text x="${x}" y="${y + 4}" text-anchor="middle">${esc(v.slice(0, 4))}</text>`;
    }
    svg.innerHTML = body;
    svg.setAttribute('aria-label', algo === 'mst' ? 'graph with its minimum spanning tree highlighted' : 'directed graph coloured by strongly connected component');
  }

  input.value = SAMPLE_EDGES;
  input.addEventListener('input', draw);
  el.querySelector('[data-algo]')!.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b) return;
    algo = b.dataset.a as 'mst' | 'scc';
    for (const x of el.querySelectorAll('[data-algo] .btn')) x.classList.toggle('on', x === b);
    draw();
  });
  draw();
  return { el, activate() {}, deactivate() {}, destroy() {} };
}
