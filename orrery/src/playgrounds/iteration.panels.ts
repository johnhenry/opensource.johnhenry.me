/**
 * Three small panels under Iteration Pipes: live values (merge / combineLatest / withLatestFrom / sample), time
 * (debounce / throttle) and transducePush. None of them evaluates typed text: every choice is from a fixed list.
 */
import {
  AsyncChannel,
  CHANNEL_END,
  mergeAsync,
  combineLatestAsync,
  withLatestFromAsync,
  sampleAsync,
  debounceAsync,
  throttleAsync,
  transducePush,
  transducers,
  type PushTransducer,
} from '@johnhenry/iteration';

export const PANELS_HTML = `
  <div class="panel lv-panel">
    <h3>Live values <span class="stat">two inputs, one operator</span></h3>
    <div class="row">
      <label class="field">operator<select id="lvOp">
        <option value="combine">combineLatestAsync([a, b])</option>
        <option value="merge">mergeAsync(a, b)</option>
        <option value="with">withLatestFromAsync(a, [b])</option>
        <option value="sample">sampleAsync(a, b)</option>
      </select></label>
    </div>
    <div class="btn-row">
      <button type="button" class="btn" id="lvA">push to a (letter)</button>
      <button type="button" class="btn" id="lvB">push to b (number)</button>
      <button type="button" class="btn small" id="lvReset">reset</button>
    </div>
    <div class="io-lane"><span class="io-name">a</span><span id="lvOutA"></span></div>
    <div class="io-lane"><span class="io-name">b</span><span id="lvOutB"></span></div>
    <div class="io-lane"><span class="io-name">out</span><span id="lvOut"></span></div>
  </div>

  <div class="panel tm-panel">
    <h3>Time <span class="stat">type, and compare what gets through</span></h3>
    <div class="row">
      <label class="field wide">keystrokes<input type="text" id="tmText" placeholder="type here" autocomplete="off"></label>
      <label class="field">ms<input type="number" id="tmMs" min="50" max="3000" step="50" value="500"></label>
      <label class="field checkbox"><input type="checkbox" id="tmLead" checked> throttle leading</label>
      <label class="field checkbox"><input type="checkbox" id="tmTrail" checked> throttle trailing</label>
    </div>
    <div class="io-lane"><span class="io-name">input</span><span id="tmRaw"></span></div>
    <div class="io-lane"><span class="io-name">debounceAsync</span><span id="tmDebounce"></span></div>
    <div class="io-lane"><span class="io-name">throttleAsync</span><span id="tmThrottle"></span></div>
  </div>

  <div class="panel tp-panel">
    <h3>transducePush <span class="stat">you push; the same transducers, no iterable</span></h3>
    <div class="row">
      <label class="field">pipeline<select id="tpPipe">
        <option value="group">group(3)</option>
        <option value="partition">partitionBy(x => x % 2)</option>
        <option value="window">window(3)</option>
        <option value="distinct">distinct()</option>
        <option value="take">take(3), group(2)</option>
      </select></label>
      <label class="field">value<input type="number" id="tpValue" value="1"></label>
    </div>
    <div class="btn-row">
      <button type="button" class="btn" id="tpStep">step(value)</button>
      <button type="button" class="btn" id="tpDrop">drop(x => x === value)</button>
      <button type="button" class="btn" id="tpComplete">complete()</button>
      <button type="button" class="btn small" id="tpReset">reset</button>
    </div>
    <div class="io-lane"><span class="io-name">emitted</span><span id="tpOut"></span></div>
    <div class="io-lane"><span class="io-name">held()</span><span id="tpHeld"></span></div>
    <div class="io-lane"><span class="io-name">halted</span><span id="tpHalted"></span></div>
    <pre class="code" id="tpLog"></pre>
  </div>`;

/** A channel as an async iterable: what a button press or keystroke put()s comes out in order. */
async function* drain<T>(channel: AsyncChannel<T>): AsyncGenerator<T> {
  for (;;) {
    const v = await channel.take();
    if (v === CHANNEL_END) return;
    yield v as T;
  }
}

function append(el: HTMLElement, value: unknown) {
  const chip = document.createElement('code');
  chip.className = 'io-chip';
  chip.textContent = JSON.stringify(value);
  el.append(chip);
  while (el.children.length > 14) el.firstElementChild!.remove();
}

/** Show everything `source` yields until it is aborted. */
function show(source: AsyncIterable<unknown>, el: HTMLElement, signal: AbortSignal) {
  void (async () => {
    try {
      for await (const value of source) append(el, value);
    } catch (err) {
      if (!signal.aborted) el.textContent = err instanceof Error ? err.message : String(err);
    }
  })();
}

export function mountPanels(host: HTMLElement): () => void {
  const $ = <T extends HTMLElement = HTMLElement>(id: string) => host.querySelector(`#${id}`) as T;

  // -- live values ------------------------------------------------------------
  const lvOp = $<HTMLSelectElement>('lvOp');
  let lvStop = () => {};
  let a: AsyncChannel<string>;
  let b: AsyncChannel<number>;
  let letters = 0;
  let numbers = 0;
  function startLive() {
    lvStop();
    const ac = new AbortController();
    const { signal } = ac;
    const inA = (a = new AsyncChannel<string>());
    const inB = (b = new AsyncChannel<number>());
    lvStop = () => { ac.abort(); void inA.break(); void inB.break(); };
    letters = 0;
    numbers = 0;
    for (const id of ['lvOutA', 'lvOutB', 'lvOut']) $(id).textContent = '';
    const out: AsyncIterable<unknown> =
      lvOp.value === 'merge' ? mergeAsync<string | number>(drain(a), drain(b), { signal })
      : lvOp.value === 'with' ? withLatestFromAsync(drain(a), [drain(b)], { signal })
      : lvOp.value === 'sample' ? sampleAsync(drain(a), drain(b), { signal })
      : combineLatestAsync([drain(a), drain(b)], { signal });
    show(out, $('lvOut'), signal);
  }
  $('lvA').addEventListener('click', () => {
    const v = String.fromCharCode(97 + (letters++ % 26));
    append($('lvOutA'), v);
    void a.put(v);
  });
  $('lvB').addEventListener('click', () => {
    const v = ++numbers;
    append($('lvOutB'), v);
    void b.put(v);
  });
  $('lvReset').addEventListener('click', startLive);
  lvOp.addEventListener('change', startLive);
  startLive();

  // -- time -------------------------------------------------------------------
  const tmText = $<HTMLInputElement>('tmText');
  const tmMs = $<HTMLInputElement>('tmMs');
  const tmLead = $<HTMLInputElement>('tmLead');
  const tmTrail = $<HTMLInputElement>('tmTrail');
  let tmStop = () => {};
  let toDebounce: AsyncChannel<string>;
  let toThrottle: AsyncChannel<string>;
  function startTime() {
    tmStop();
    const ac = new AbortController();
    const { signal } = ac;
    const d = (toDebounce = new AsyncChannel<string>());
    const t = (toThrottle = new AsyncChannel<string>());
    tmStop = () => { ac.abort(); void d.break(); void t.break(); };
    for (const id of ['tmRaw', 'tmDebounce', 'tmThrottle']) $(id).textContent = '';
    const ms = Math.min(3000, Math.max(50, Number(tmMs.value) || 500));
    show(debounceAsync(ms, drain(d), { signal }), $('tmDebounce'), signal);
    show(throttleAsync(ms, drain(t), { leading: tmLead.checked, trailing: tmTrail.checked, signal }), $('tmThrottle'), signal);
  }
  tmText.addEventListener('input', () => {
    const v = tmText.value;
    append($('tmRaw'), v);
    void toDebounce.put(v);
    void toThrottle.put(v);
  });
  for (const el of [tmMs, tmLead, tmTrail]) el.addEventListener('change', startTime);
  startTime();

  // -- transducePush ----------------------------------------------------------
  const { group, partitionBy, distinct, take } = transducers;
  const windowOf = transducers.window;
  const PIPES: Record<string, () => PushTransducer<number, unknown>> = {
    group: () => transducePush(group<number>(3)),
    partition: () => transducePush(partitionBy((x: number) => x % 2)),
    window: () => transducePush(windowOf<number>(3)),
    distinct: () => transducePush(distinct<number>()),
    take: () => transducePush(take<number>(3), group<number>(2)),
  };
  const tpPipe = $<HTMLSelectElement>('tpPipe');
  const tpValue = $<HTMLInputElement>('tpValue');
  let pipe: PushTransducer<number, unknown>;
  const log: string[] = [];
  function note(line: string, out: unknown[] = []) {
    log.push(line);
    $('tpLog').textContent = log.slice(-6).join('\n');
    for (const v of out) append($('tpOut'), v);
    $('tpHeld').textContent = JSON.stringify(pipe.held());
    $('tpHalted').textContent = String(pipe.halted);
  }
  function startPush() {
    pipe = PIPES[tpPipe.value]();
    log.length = 0;
    $('tpOut').textContent = '';
    note('new pipeline');
  }
  $('tpStep').addEventListener('click', () => {
    const v = Number(tpValue.value);
    const out = pipe.step(v);
    note(`step(${v}) → ${JSON.stringify(out)}`, out);
    tpValue.value = String(v + 1);
  });
  $('tpDrop').addEventListener('click', () => {
    const v = Number(tpValue.value);
    note(`drop(x => x === ${v}) → ${pipe.drop((x) => x === v)}`);
  });
  $('tpComplete').addEventListener('click', () => {
    const out = pipe.complete();
    note(`complete() → ${JSON.stringify(out)}`, out);
  });
  const restart = () => { tpValue.value = '1'; startPush(); };
  $('tpReset').addEventListener('click', restart);
  tpPipe.addEventListener('change', restart);
  startPush();

  return () => { lvStop(); tmStop(); };
}
