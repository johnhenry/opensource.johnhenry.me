import type { Playground } from '../registry';
import {
  createSignals,
  pointer,
  scroll,
  viewport,
  keyboard,
  date,
  random,
  input,
  cycle,
  gamepad,
  audio,
  framed,
  functionsCss,
  type Signals,
} from '@johnhenry/css-signals';
import { readState, writeState, copyLink } from '../state';
import './signals.css';
import './signals.rules.css';
import rulesSource from './signals.rules.css?raw';
import { time } from './signals.time-source';
import timeSourceText from './signals.time-source.ts?raw';

// ---- deep-linkable state --------------------------------------------------
// Persisted: which widgets are expanded, the range input value, the cycle
// color index. (`expanded` lists the open widgets among the original eight;
// widgets added since are listed in `folded` when closed, so an older link
// does not close them.) NOT persisted: the microphone toggle (it re-requests a live
// device permission, so a shared link should never auto-enable it).
const WIDGET_IDS = ['spotlight', 'sprite', 'clock', 'ring', 'confetti', 'range', 'cycle', 'gamepad'] as const;
const LATER_IDS = ['zones', 'facts', 'text', 'smooth', 'custom'] as const;
type WidgetId = (typeof WIDGET_IDS)[number] | (typeof LATER_IDS)[number];
const isLater = (id: WidgetId) => (LATER_IDS as readonly string[]).includes(id);
const STATE_DEFAULTS = { size: 50, cycleIndex: 0, expanded: [...WIDGET_IDS] as WidgetId[], folded: [] as WidgetId[] };

const PREFIX = 'room';
const WASD = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
const CONFETTI_COUNT = 10; // one --room-random-{2i} / {2i+1} pair (x, y) per piece
const RANDOM_COUNT = CONFETTI_COUNT * 2;
const AUDIO_BINS = 8;

/**
 * The microphone behind an AnalyserNode, as css-signals' microphoneAnalyser() gives it, except that nothing here waits on
 * the AudioContext. Where the browser holds audio back (Firefox does, for a page with no microphone permission of its
 * own) resume() never settles, and a caller waiting for it is left with the stream open and no stop() to close it. The
 * context starts by itself once the browser allows it; stop() ends the tracks at once and closes the context behind it.
 */
async function openMicrophone(fftSize = 256): Promise<{ analyser: AnalyserNode; stop: () => Promise<void> }> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
  const context = new AudioContext();
  const stop = async () => {
    for (const track of stream.getTracks()) track.stop();
    if (context.state !== 'closed') void context.close().catch(() => {});
  };
  try {
    if (context.state === 'suspended') void context.resume().catch(() => {});
    const analyser = context.createAnalyser();
    analyser.fftSize = fftSize;
    context.createMediaStreamSource(stream).connect(analyser);
    return { analyser, stop };
  } catch (err) {
    await stop();
    throw err;
  }
}

const SWATCHES = ['#ff6b6b', '#4dd0e1', '#ffd166', '#9b5de5', '#06d6a0'];

const playground: Playground = {
  id: 'signals',
  title: 'Signal Sky',
  pkg: '@johnhenry/css-signals',
  hue: 325,
  blurb: 'Pointer, scroll, time and keys become typed CSS variables. No JS in the styling loop.',
  docs: 'https://opensource.johnhenry.me/css-signals/',
  mount(host) {
    try {
      return buildRoom(host);
    } catch (err) {
      host.innerHTML = `<pre class="code">${escapeHtml(String((err as Error)?.stack ?? err))}</pre>`;
    }
  },
};
export default playground;

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

function buildRoom(host: HTMLElement): () => void {
  const state = readState(STATE_DEFAULTS);
  const isExpanded = (id: WidgetId) => (isLater(id) ? !state.folded.includes(id) : state.expanded.includes(id));
  const fold = (id: WidgetId, label: string) =>
    `<button class="pg-fold" type="button" data-fold="${id}" aria-expanded="${isExpanded(id)}" title="collapse/expand this widget">${isExpanded(id) ? '−' : '+'}</button>` +
    `<span class="pg-fold-label" aria-hidden="true">${label}</span>`;
  const widgetClass = (id: WidgetId, extra = '') => `pg-widget ${extra} ${isExpanded(id) ? '' : 'collapsed'}`.trim();

  const confettiSpans = Array.from({ length: CONFETTI_COUNT }, (_, i) => {
    const x = i * 2;
    const y = i * 2 + 1;
    return `<span style="--px: var(--room-random-${x}); --py: var(--room-random-${y})"></span>`;
  }).join('');

  const swatchValues = SWATCHES.join(';');

  host.innerHTML = `
    <div class="pg-signals">
      <div class="pg-topbar">
        <p class="pg-hint">widgets you collapse, the size slider and the cycle color stay in the link below. The mic toggle never does.</p>
        <button class="btn pg-copy-link" type="button">🔗 copy link</button>
      </div>
      <div class="pg-stage panel">
        <div class="${widgetClass('spotlight', 'pg-spotlight-wrap')}" data-widget="spotlight">
          ${fold('spotlight', 'tilt + spotlight')}
          <div class="pg-spotlight">
            <div class="pg-tilt-card">
              <div class="pg-tilt-inner">
                <strong>tilt + spotlight</strong>
                <span>pointer-x/y-progress</span>
              </div>
            </div>
          </div>
        </div>

        <div class="${widgetClass('sprite', 'pg-sprite-field')}" data-widget="sprite">
          ${fold('sprite', 'WASD sprite')}
          <div class="pg-sprite" aria-hidden="true"></div>
          <p class="pg-hint">hold <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>, no click needed</p>
        </div>

        <div class="${widgetClass('clock', 'pg-clock-block')}" data-widget="clock">
          ${fold('clock', 'analog clock')}
          <div class="pg-clock-face">
            <div class="pg-hand pg-hand-hour"></div>
            <div class="pg-hand pg-hand-minute"></div>
            <div class="pg-hand pg-hand-second"></div>
            <div class="pg-clock-pin"></div>
          </div>
          <p class="pg-hint">date-hour/minute/second</p>
        </div>

        <div class="${widgetClass('zones', 'pg-zones-block')}" data-widget="zones">
          ${fold('zones', 'three zones')}
          <div class="pg-zones">
            <span>local <span class="pg-zone-local"></span></span>
            <span>UTC <span class="pg-zone-utc"></span></span>
            <span>Asia/Tokyo <span class="pg-zone-tokyo"></span></span>
          </div>
          <p class="pg-hint">three date() sources</p>
        </div>

        <div class="${widgetClass('ring', 'pg-ring-block')}" data-widget="ring">
          ${fold('ring', 'scroll ring')}
          <div class="pg-ring"><div class="pg-ring-hole"></div></div>
          <p class="pg-hint">scroll this page — scroll-y-progress</p>
        </div>

        <div class="${widgetClass('confetti', 'pg-confetti-block')}" data-widget="confetti">
          ${fold('confetti', 'confetti')}
          <div class="pg-confetti">${confettiSpans}</div>
          <button class="btn pg-reroll" type="button">re-roll random()</button>
        </div>

        <div class="${widgetClass('range', 'pg-range-block')}" data-widget="range">
          ${fold('range', 'size → shape')}
          <label class="field">
            size → shape
            <input type="range" data-signal="size" min="10" max="100" value="${state.size}">
          </label>
          <div class="pg-blob"></div>
        </div>

        <div class="${widgetClass('text', 'pg-text-block')}" data-widget="text">
          ${fold('text', 'text + checkbox')}
          <label class="field">
            name
            <input type="text" data-signal="name" value="Ada" maxlength="24">
          </label>
          <label class="pg-audio-toggle-row"><input type="checkbox" data-signal="glow"> glow</label>
          <div class="pg-name-tag"></div>
        </div>

        <div class="${widgetClass('smooth', 'pg-smooth-block')}" data-widget="smooth">
          ${fold('smooth', 'smoothing')}
          <label class="field">
            pointer smoothing (0 to 1000 ms)
            <input type="range" data-signal="smooth" min="0" max="1000" step="50" value="0">
          </label>
          <p class="pg-hint">a CSS transition on the pointer progress values; move the pointer and watch the tilt card</p>
        </div>

        <div class="${widgetClass('facts', 'pg-facts-block')}" data-widget="facts">
          ${fold('facts', 'page facts')}
          <div class="pg-facts">
            <span>viewport <span class="pg-viewport-size"></span></span>
            <span class="pg-badges"><span class="pg-badge-top">top level</span><span class="pg-badge-iframe">in an iframe</span></span>
            <span class="pg-gate-mode"></span>
          </div>
          <div class="pg-gate-track"><div class="pg-gate-bar"></div></div>
          <p class="pg-hint">the bar follows pointer-x-progress</p>
        </div>

        <div class="${widgetClass('custom', 'pg-custom-block')}" data-widget="custom">
          ${fold('custom', 'custom source')}
          <div class="pg-time-second"></div>
          <pre class="code pg-time-source"></pre>
        </div>

        <div class="${widgetClass('cycle', 'pg-cycle-block')}" data-widget="cycle">
          ${fold('cycle', 'cycle()')}
          <button class="pg-swatch" type="button" data-signal-cycle="accent" data-signal-values="${swatchValues}">
            click to cycle()
          </button>
        </div>

        <div class="${widgetClass('gamepad', 'pg-gamepad-block')}" data-widget="gamepad">
          ${fold('gamepad', 'gamepad stick')}
          <div class="pg-pad-arena"><div class="pg-pad-dot"></div></div>
          <p class="pg-hint">connect a gamepad, move the left stick</p>
        </div>
      </div>

      <aside class="pg-side">
        <div class="panel pg-audio-panel">
          <label class="pg-audio-toggle-row">
            <input type="checkbox" class="pg-audio-toggle">
            enable microphone visualizer (opt-in, off by default)
          </label>
          <div class="pg-bars">${Array.from({ length: AUDIO_BINS }, () => '<span></span>').join('')}</div>
          <p class="pg-hint pg-audio-status">microphone off</p>
        </div>

        <div class="panel pg-inspector">
          <h3>live inspector</h3>
          <p class="pg-hint">the planet's <code>--room-*</code> properties, read via <code>getComputedStyle</code> on an rAF loop — the one place this planet's JS reads a CSS value back.</p>
          <div class="pg-inspector-list"></div>
        </div>

        <div class="panel pg-stylesheet">
          <h3>stylesheet</h3>
          <p class="pg-hint">the actual rules driving every widget above. It's just <code>var()</code>.</p>
          <pre class="code pg-stylesheet-pre"></pre>
        </div>
      </aside>
    </div>
  `;

  const stage = host.querySelector<HTMLElement>('.pg-signals')!;
  const inspectorList = host.querySelector<HTMLElement>('.pg-inspector-list')!;
  const stylesheetPre = host.querySelector<HTMLElement>('.pg-stylesheet-pre')!;
  const rerollBtn = host.querySelector<HTMLButtonElement>('.pg-reroll')!;
  const audioToggle = host.querySelector<HTMLInputElement>('.pg-audio-toggle')!;
  const audioStatus = host.querySelector<HTMLElement>('.pg-audio-status')!;
  const bars = Array.from(host.querySelectorAll<HTMLElement>('.pg-bars span'));

  stylesheetPre.textContent = rulesSource;
  host.querySelector<HTMLElement>('.pg-time-source')!.textContent = timeSourceText;

  const randomSource = random({ count: RANDOM_COUNT, seed: 7 });
  const gamepadSource = gamepad({ limit: 1 });
  // The --room-map() @function, for the lifetime of the instance.
  const helpers = { name: 'helpers', start: ({ adoptCss }: { adoptCss: (css: string) => () => void }) => adoptCss(functionsCss(PREFIX)) };

  const signals: Signals = createSignals({ prefix: PREFIX, target: stage }).use(
    pointer(),
    scroll(),
    viewport(),
    keyboard({ keys: WASD }),
    date(),
    date({ utc: true }),
    date({ timeZone: 'Asia/Tokyo' }),
    framed(),
    helpers,
    time(),
    randomSource,
    input(),
    cycle(),
    gamepadSource,
  );

  // ---- deep link: fold state, range value, cycle index (never the mic) ----
  const syncUrl = () => writeState(state, STATE_DEFAULTS);

  const foldBtns = Array.from(host.querySelectorAll<HTMLButtonElement>('.pg-fold'));
  const onFoldClick = (e: Event) => {
    const btn = e.currentTarget as HTMLButtonElement;
    const id = btn.dataset.fold as WidgetId;
    const widget = btn.closest<HTMLElement>('.pg-widget')!;
    const nowExpanded = !isExpanded(id);
    widget.classList.toggle('collapsed', !nowExpanded);
    btn.setAttribute('aria-expanded', String(nowExpanded));
    btn.textContent = nowExpanded ? '−' : '+';
    if (isLater(id)) {
      state.folded = nowExpanded ? state.folded.filter((x) => x !== id) : [...state.folded, id];
    } else {
      state.expanded = nowExpanded ? [...state.expanded, id] : state.expanded.filter((x) => x !== id);
    }
    syncUrl();
  };
  for (const btn of foldBtns) btn.addEventListener('click', onFoldClick);

  const sizeInput = host.querySelector<HTMLInputElement>('input[data-signal="size"]')!;
  const onSizeInput = () => {
    state.size = Number(sizeInput.value) || STATE_DEFAULTS.size;
    syncUrl();
  };
  sizeInput.addEventListener('input', onSizeInput);

  // css-signals' cycle() tracks its own index internally and starts at 0 on
  // mount; replay saved clicks (guarded) to fast-forward it back to the
  // link's color without writing the state we're restoring from.
  const cycleBtn = host.querySelector<HTMLButtonElement>('.pg-swatch')!;
  let restoringCycle = false;
  let cycleIndex = 0;
  const onCycleClick = () => {
    if (restoringCycle) return;
    cycleIndex = (cycleIndex + 1) % SWATCHES.length;
    state.cycleIndex = cycleIndex;
    syncUrl();
  };
  cycleBtn.addEventListener('click', onCycleClick);
  if (state.cycleIndex > 0) {
    restoringCycle = true;
    for (let i = 0; i < state.cycleIndex % SWATCHES.length; i++) cycleBtn.click();
    cycleIndex = state.cycleIndex % SWATCHES.length;
    restoringCycle = false;
  }

  const copyLinkBtn = host.querySelector<HTMLButtonElement>('.pg-copy-link')!;
  const onCopyLink = async () => {
    syncUrl();
    await new Promise((r) => setTimeout(r, 200)); // writeState is debounced
    await copyLink();
    copyLinkBtn.textContent = '✓ copied';
    setTimeout(() => { copyLinkBtn.textContent = '🔗 copy link'; }, 1400);
  };
  copyLinkBtn.addEventListener('click', onCopyLink);

  // ---- Live inspector: the only place this planet reads a CSS value back into JS. ----
  const propertyKeys = [
    'pointer-x', 'pointer-y', 'pointer-x-progress', 'pointer-y-progress', 'pointer-down', 'pointer-inside',
    'scroll-x-progress', 'scroll-y-progress',
    'viewport-width', 'viewport-height',
    'key-alt', 'key-ctrl', 'key-meta', 'key-shift', 'key-KeyW', 'key-KeyA', 'key-KeyS', 'key-KeyD',
    'date-second', 'date-minute', 'date-hour', 'date-hour24', 'date-am', 'date-pm',
    'date-weekday', 'date-monthday', 'date-month', 'date-year',
    'date-utc-hour24', 'date-utc-minute', 'date-asia-tokyo-hour24', 'date-asia-tokyo-minute',
    'framed-top', 'framed-iframe', 'time-second',
    ...Array.from({ length: RANDOM_COUNT }, (_, i) => `random-${i}`),
    'input-size', 'input-name', 'input-glow', 'input-smooth',
    'cycle-accent', 'cycle-accent-index',
    'gamepad-0-connected', 'gamepad-0-axis-0', 'gamepad-0-axis-1',
  ];
  const audioKeys = [
    'audio-level', 'audio-bass', 'audio-mid', 'audio-treble',
    ...Array.from({ length: AUDIO_BINS }, (_, i) => `audio-bin-${i}`),
  ];
  let includeAudioKeys = false;

  const inspectorRows = new Map<string, HTMLElement>();
  function ensureRow(key: string) {
    let row = inspectorRows.get(key);
    if (row) return row;
    row = document.createElement('div');
    row.className = 'pg-inspector-row';
    row.innerHTML = `<span class="pg-inspector-key">--${PREFIX}-${key}</span><span class="pg-inspector-val"></span>`;
    inspectorList.appendChild(row);
    inspectorRows.set(key, row);
    return row;
  }
  for (const key of propertyKeys) ensureRow(key);

  let raf = 0;
  function tick() {
    const style = getComputedStyle(stage);
    const keys = includeAudioKeys ? propertyKeys.concat(audioKeys) : propertyKeys;
    for (const key of keys) {
      const row = ensureRow(key);
      const val = style.getPropertyValue(`--${PREFIX}-${key}`).trim();
      const valEl = row.querySelector('.pg-inspector-val')!;
      valEl.textContent = val === '' ? '–' : val;
    }
    raf = requestAnimationFrame(tick);
  }
  raf = requestAnimationFrame(tick);

  // ---- re-roll random() ----
  const onReroll = () => randomSource.reset();
  rerollBtn.addEventListener('click', onReroll);

  // ---- opt-in microphone audio() ----
  // The audio source gets its own instance, so turning the mic off can dispose it
  // (there is no way to remove one source). It writes only audio-* keys.
  let audioStop: (() => Promise<void>) | null = null;
  let audioBusy = false;
  let disposed = false;
  const onAudioToggle = async () => {
    if (audioBusy) return;
    if (audioToggle.checked) {
      audioBusy = true;
      audioStatus.textContent = 'requesting microphone…';
      try {
        const mic = await openMicrophone();
        // The planet may have been torn down while the permission prompt was open.
        if (disposed) {
          await mic.stop();
          return;
        }
        const audioSignals = createSignals({ prefix: PREFIX, target: stage });
        audioStop = () => {
          audioSignals.dispose();
          return mic.stop();
        };
        audioSignals.use(audio({ analyser: mic.analyser, bins: AUDIO_BINS }));
        for (let i = 0; i < AUDIO_BINS; i++) bars[i].style.setProperty('--lvl', `var(--room-audio-bin-${i}, 0)`);
        includeAudioKeys = true;
        audioStatus.textContent = 'microphone live';
      } catch (err) {
        await audioStop?.();
        audioStop = null;
        audioToggle.checked = false;
        audioStatus.textContent = `microphone denied: ${(err as Error)?.message ?? err}`;
      } finally {
        audioBusy = false;
      }
    } else {
      audioBusy = true;
      try {
        await audioStop?.();
      } finally {
        audioStop = null;
        includeAudioKeys = false;
        for (const bar of bars) bar.style.removeProperty('--lvl');
        audioStatus.textContent = 'microphone off';
        audioBusy = false;
      }
    }
  };
  audioToggle.addEventListener('change', onAudioToggle);

  return () => {
    disposed = true;
    cancelAnimationFrame(raf);
    rerollBtn.removeEventListener('click', onReroll);
    for (const btn of foldBtns) btn.removeEventListener('click', onFoldClick);
    sizeInput.removeEventListener('input', onSizeInput);
    cycleBtn.removeEventListener('click', onCycleClick);
    copyLinkBtn.removeEventListener('click', onCopyLink);
    audioToggle.removeEventListener('change', onAudioToggle);
    audioStop?.(); // release the microphone stream and close the AudioContext for real
    signals.dispose();
  };
}
