/**
 * Deep-linkable planet state. The hash is `#/<planet>?k=v&k2=v2`.
 * Values that aren't plain strings are JSON-encoded.
 */
function parse(): URLSearchParams {
  const q = location.hash.split('?')[1] ?? '';
  return new URLSearchParams(q);
}

export function readState<T extends Record<string, unknown>>(defaults: T): T {
  const p = parse();
  const out: Record<string, unknown> = { ...defaults };
  for (const [k, v] of p) {
    if (!(k in defaults)) continue;
    const d = defaults[k];
    if (typeof d === 'string') out[k] = v;
    // A link is anyone's text, and planets write these values into their markup. So only a value of the default's own kind
    // is taken: a number or flag stays a number or flag (`?autorun=1` for a flag is fine), a list a list.
    else { try { const parsed = JSON.parse(v); if (kind(parsed) === kind(d)) out[k] = parsed; } catch { /* keep the default */ } }
  }
  return out as T;
}
const kind = (x: unknown): string => (Array.isArray(x) ? 'list' : typeof x === 'number' || typeof x === 'boolean' ? 'scalar' : x === null ? 'null' : typeof x);

const planetNow = (): string => location.hash.replace(/^#\/?/, '').split('?')[0];

let t: number | undefined;
/**
 * Replace the hash query without triggering navigation (debounced). The write belongs to the planet that was showing when
 * this was called: if the visitor has moved on by the time the timer fires, it is dropped, so one planet's keys never land
 * on the next planet's link.
 */
export function writeState(state: Record<string, unknown>, defaults?: Record<string, unknown>): void {
  clearTimeout(t);
  const planet = planetNow();
  t = window.setTimeout(() => {
    if (planetNow() !== planet) return;
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(state)) {
      if (v === undefined || v === null) continue;
      if (defaults && JSON.stringify(defaults[k]) === JSON.stringify(v)) continue;
      p.set(k, typeof v === 'string' ? v : JSON.stringify(v));
    }
    const q = p.toString();
    history.replaceState(null, '', `#/${planet}${q ? '?' + q : ''}`);
  }, 150);
}
/** Drop a write that has not happened yet. The router calls this when it leaves a planet. */
export function cancelPendingWrite(): void { clearTimeout(t); }

/** Put `text` on the clipboard. True only if it got there. */
export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* no permission, no focus, or no Clipboard API: try the older way */ }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { /* not allowed either */ }
  ta.remove();
  return ok;
}

/** Shows the link in a field the visitor can copy by hand, for when the clipboard refused it. */
function showLinkToCopy(url: string): void {
  document.querySelector('.copy-fallback')?.remove();
  const bar = document.createElement('div');
  bar.className = 'copy-fallback';
  bar.setAttribute('role', 'alert');
  const label = document.createElement('label');
  label.textContent = 'The browser did not allow copying. Copy the link from here: ';
  const field = document.createElement('input');
  field.type = 'text';
  field.readOnly = true;
  field.value = url;
  label.append(field);
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'tb-btn';
  close.setAttribute('aria-label', 'Dismiss');
  close.textContent = '\u2715';
  close.addEventListener('click', () => bar.remove());
  bar.append(label, close);
  document.body.appendChild(bar);
  field.focus();
  field.select();
}

/**
 * Copy the current deep link to the clipboard; resolves with the URL once it is there.
 * If the browser refuses, the link is shown in a field to copy by hand and the promise stays pending, so a caller's
 * "copied" label after `await copyLink()` never shows for a copy that did not happen. Callers that need to act on a
 * failure use copyText().
 */
export function copyLink(): Promise<string> {
  const url = location.href;
  return new Promise((resolve) => {
    void copyText(url).then((ok) => { if (ok) resolve(url); else showLinkToCopy(url); });
  });
}

/**
 * Code that arrives with a link (or a handoff) waits for the visitor. A planet passes the code-bearing texts it is starting
 * from; if any is not byte-identical to one of its own built-in texts, `held` is true and the planet must not evaluate
 * anything until release(), which its Run control calls. `notice` says so in the planet, naming that control; given `run`,
 * it carries a Run button of its own, for planets that otherwise evaluate as you type.
 */
export interface LinkCode { held: boolean; readonly notice: HTMLElement; release(): void }
export function linkCode(builtIn: Iterable<string>, arrived: Iterable<string | null | undefined>, run?: (() => void) | null, control = 'Run'): LinkCode {
  const own = new Set(builtIn);
  const notice = document.createElement('div');
  notice.className = 'handoff-banner link-code-notice';
  notice.setAttribute('role', 'status');
  notice.append(`This link carries code. Review it, then press ${control}.`);
  const gate: LinkCode = {
    held: [...arrived].some((text) => !!text && !own.has(text)),
    notice,
    release() { gate.held = false; notice.remove(); },
  };
  if (run) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn primary';
    b.textContent = 'Run';
    b.addEventListener('click', () => { gate.release(); run(); });
    notice.append(b);
  }
  return gate;
}
