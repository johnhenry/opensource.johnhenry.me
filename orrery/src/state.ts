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

let t: number | undefined;
/** Replace the hash query without triggering navigation (debounced). */
export function writeState(state: Record<string, unknown>, defaults?: Record<string, unknown>): void {
  clearTimeout(t);
  t = window.setTimeout(() => {
    const planet = location.hash.replace(/^#\/?/, '').split('?')[0];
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

/** Copy the current deep link to the clipboard; returns the URL. */
export async function copyLink(): Promise<string> {
  const url = location.href;
  try { await navigator.clipboard.writeText(url); } catch {}
  return url;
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
