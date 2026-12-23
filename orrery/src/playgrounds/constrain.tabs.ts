/**
 * The three Constraint Loom tabs without rectangles: a two-way converter (`constrain`), related OKLCH colors
 * (`createPalette`) and a product of two editable values (`nonlinear`). Each builds its own model when first opened.
 */
import { atLeast, atMost, constrain, createPalette, equal, share } from '@johnhenry/constrain';
import { complementary } from '@johnhenry/constrain/recipes';
import { nonlinear } from '@johnhenry/constrain/nonlinear';

interface Answer { ok: boolean; outcome: string; reason?: string; message?: string }

const num = (n: number) => String(Math.round(n * 1000) / 1000);
const field = (name: string, label: string) => `<label class="field"><span>${label}</span><input type="number" step="any" data-v="${name}"></label>`;
const say = (a: Answer) => (a.ok ? a.outcome : `rejected: ${a.reason ?? ''}. ${a.message ?? ''}`);

/** Number inputs bound to a scalar model: a change edits the model, and every input shows what was accepted. */
function bind(el: HTMLElement, names: string[], read: (n: string) => number, edit: (n: string, v: number) => Answer, note: (n: string | null, a: Answer | null) => string) {
  const input = (n: string) => el.querySelector<HTMLInputElement>(`[data-v="${n}"]`)!;
  const paint = (n: string | null, a: Answer | null) => {
    for (const x of names) input(x).value = num(read(x));
    el.querySelector('[data-out]')!.textContent = note(n, a);
  };
  for (const n of names) input(n).addEventListener('change', () => {
    const v = input(n).value.trim() === '' ? NaN : Number(input(n).value);
    paint(n, Number.isFinite(v) ? edit(n, v) : null);
  });
  paint(null, null);
}

export function mountConverter(el: HTMLElement): void {
  el.innerHTML = `
    <div class="cl-grid">
      <div class="panel" data-model="temperature">
        <strong>Temperature, either way</strong>
        <p class="hint"><code>equal(fahrenheit, celsius.times(9).dividedBy(5).plus(32))</code> and <code>atMost(celsius, 100)</code>. Edit either field.</p>
        ${field('celsius', 'celsius')}${field('fahrenheit', 'fahrenheit')}
        <p class="hint" data-out aria-live="polite"></p>
      </div>
      <div class="panel" data-model="timeline">
        <strong>A clip on a timeline</strong>
        <p class="hint"><code>equal(end, start.plus(duration))</code>, <code>atLeast(start, 0)</code>, <code>atLeast(duration, 1)</code>. Edit any of the three.</p>
        ${field('start', 'start (s)')}${field('duration', 'duration (s)')}${field('end', 'end (s)')}
        <p class="hint" data-out aria-live="polite"></p>
      </div>
    </div>`;

  const t = constrain({ celsius: 20, fahrenheit: 68 });
  const { celsius, fahrenheit } = t.refs;
  t.add(equal(fahrenheit, celsius.times(9).dividedBy(5).plus(32)), atMost(celsius, 100, { name: 'Dial maximum' }));
  bind(el.querySelector('[data-model="temperature"]')!, ['celsius', 'fahrenheit'],
    (n) => t.values[n as 'celsius'],
    (n, v) => t.edit(t.refs[n as 'celsius'], v),
    (n, a) => {
      if (!a) return '';
      const x = t.explain(t.refs[n as 'celsius']);
      return `${say(a)}${x.limitedBy.length ? `. Limited by ${x.limitedBy.join(', ')}` : ''}`;
    });

  const clip = constrain({ start: 2, duration: 5, end: 7 });
  const { start, duration, end } = clip.refs;
  clip.add(equal(end, start.plus(duration)), atLeast(start, 0), atLeast(duration, 1));
  bind(el.querySelector('[data-model="timeline"]')!, ['start', 'duration', 'end'],
    (n) => clip.values[n as 'start'],
    (n, v) => clip.edit(clip.refs[n as 'start'], v),
    (_, a) => (a ? say(a) : ''));
}

export function mountPalette(el: HTMLElement): void {
  const slider = (k: string, max: number, step: number) => `<label class="field"><span>${k} <b data-n="${k}"></b></span><input type="range" min="0" max="${max}" step="${step}" data-c="${k}"></label>`;
  el.innerHTML = `
    <div class="panel">
      <strong>Two OKLCH colors, related</strong>
      <p class="hint"><code>complementary(accent, brand)</code> and <code>share([brand.chroma, accent.chroma])</code>. An edit that leaves sRGB is rejected and nothing changes: raise the chroma to see it.</p>
      <div class="cl-swatches"><div class="cl-swatch" data-s="brand"></div><div class="cl-swatch" data-s="accent"></div></div>
      <div class="cl-grid">
        <div>${slider('lightness', 1, 0.01)}${slider('chroma', 0.37, 0.005)}${slider('hue', 360, 1)}</div>
        <div><p>brand <code data-css="brand"></code></p><p>accent <code data-css="accent"></code></p><p class="hint" data-out aria-live="polite"></p></div>
      </div>
    </div>`;
  const palette = createPalette({ colors: { brand: { lightness: 0.65, chroma: 0.08, hue: 30 }, accent: { lightness: 0.65, chroma: 0.08, hue: 210 } } });
  const { brand, accent } = palette.refs;
  palette.add(complementary(accent, brand), share([brand.chroma, accent.chroma]));
  const paint = (note: string) => {
    for (const c of ['brand', 'accent'] as const) {
      const css = palette.css(c);
      el.querySelector<HTMLElement>(`[data-s="${c}"]`)!.style.background = css;
      el.querySelector(`[data-css="${c}"]`)!.textContent = css;
    }
    for (const i of el.querySelectorAll<HTMLInputElement>('[data-c]')) {
      const k = i.dataset.c as 'lightness' | 'chroma' | 'hue';
      i.value = String(palette.values.brand[k]);
      el.querySelector(`[data-n="${k}"]`)!.textContent = num(palette.values.brand[k]);
    }
    el.querySelector('[data-out]')!.textContent = note;
  };
  for (const i of el.querySelectorAll<HTMLInputElement>('[data-c]')) {
    i.addEventListener('input', () => paint(say(palette.edit(brand, { [i.dataset.c!]: Number(i.value) }))));
  }
  paint('');
}

export function mountNonlinear(el: HTMLElement): void {
  el.innerHTML = `
    <div class="panel" data-model="area">
      <strong>area = width × height</strong>
      <p class="hint">Two editable values multiplied need <code>constrain(values, { solver: nonlinear() })</code>. Edit any field; the solver finds a nearby solution, not the only one.</p>
      <div class="cl-grid">${field('width', 'width')}${field('height', 'height')}${field('area', 'area')}</div>
      <p class="hint" data-out aria-live="polite"></p>
    </div>`;
  const m = constrain({ width: 8, height: 5, area: 40 }, { solver: nonlinear() });
  const { width, height, area } = m.refs;
  m.add(equal(area, width.times(height)), atLeast(width, 1), atLeast(height, 1));
  bind(el, ['width', 'height', 'area'],
    (n) => m.values[n as 'width'],
    (n, v) => m.edit(m.refs[n as 'width'], v),
    (_, a) => (a ? say(a) : ''));
}
