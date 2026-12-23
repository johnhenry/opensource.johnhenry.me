/**
 * The optional Node companion (`npm run node`, http://localhost:7777).
 * Nothing here contacts it until the visitor asks: connectCompanion() does, from a button; probeCompanion() only reports a
 * connection made earlier in this tab. Neither throws.
 */
export interface CompanionDemo { id: string; describe: string; ok: boolean; error: string | null }
export interface Companion { name: string; port: number; node: string; platform: string; arch: string; demos: CompanionDemo[]; base: string; wsBase: string }

export const DEFAULT_COMPANION_URL = 'http://localhost:7777';
const KEY = 'orrery:companion-url';

/** The configured companion origin (Settings page), falling back to the default. */
export function getCompanionUrl(): string {
  try { return (localStorage.getItem(KEY) || DEFAULT_COMPANION_URL).replace(/\/+$/, ''); } catch { return DEFAULT_COMPANION_URL; }
}
export function setCompanionUrl(url: string): void {
  const v = url.trim().replace(/\/+$/, '');
  try { if (!v || v === DEFAULT_COMPANION_URL) localStorage.removeItem(KEY); else localStorage.setItem(KEY, v); } catch {}
  cached = null;
  setOn(false);
}
/** Kept for callers that referenced the old constant; prefer getCompanionUrl(). */
export const COMPANION_URL = DEFAULT_COMPANION_URL;

// Set once the visitor has connected in this tab. sessionStorage on purpose: a reload keeps the connection, a new visit
// starts quiet again.
const ON_KEY = 'orrery:companion-on';
let on = (() => { try { return sessionStorage.getItem(ON_KEY) === '1'; } catch { return false; } })();
function setOn(v: boolean): void {
  on = v;
  try { if (v) sessionStorage.setItem(ON_KEY, '1'); else sessionStorage.removeItem(ON_KEY); } catch {}
}
let cached: Promise<Companion | null> | null = null;

async function fetchManifest(timeoutMs: number): Promise<Companion | null> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const base = getCompanionUrl();
    const r = await fetch(`${base}/orrery.json`, { signal: ctl.signal });
    if (!r.ok) return null;
    const j = await r.json();
    return { ...j, base, wsBase: base.replace(/^http/, 'ws') } as Companion;
  } catch { return null; } finally { clearTimeout(t); }
}

/**
 * The companion, if the visitor has already connected to it in this tab; otherwise null WITHOUT touching the network.
 * Safe to call on load. A request to localhost makes browsers ask "Allow this site to connect to devices on your local
 * network?", so the first one must come from connectCompanion(), behind a button.
 */
export function probeCompanion(): Promise<Companion | null> {
  if (!on) return Promise.resolve(null);
  return (cached ??= fetchManifest(1200).then((c) => { if (!c) setOn(false); return c; }));
}

/** Fired on window after every connectCompanion(). `turnedOn`: this tab had no connection before and has one now. */
export const COMPANION_EVENT = 'orrery:companion';
export interface CompanionEventDetail { companion: Companion | null; turnedOn: boolean }

/**
 * Contact the companion. Call ONLY from a click (or other deliberate action) that says so: this is what may bring up the
 * browser's local network prompt. The long timeout leaves the visitor time to answer it; a companion that isn't running
 * refuses at once.
 */
export async function connectCompanion(): Promise<Companion | null> {
  const wasOn = on;
  const c = await fetchManifest(60_000);
  cached = Promise.resolve(c);
  setOn(!!c);
  window.dispatchEvent(new CustomEvent<CompanionEventDetail>(COMPANION_EVENT, { detail: { companion: c, turnedOn: !!c && !wasOn } }));
  return c;
}

/** Does the companion host a given demo id (and did it mount without error)? */
export function hasDemo(c: Companion | null, id: string): boolean {
  return !!c?.demos.find((d) => d.id === id && d.ok);
}

/** What to expect from a connect button, next to it. */
export const CONNECT_HINT = 'Your browser may ask to allow access to your local network. That is this connection.';

/**
 * Why a request to `url` may have failed even though its server is running: Safari lets no https page contact an http
 * address, not even localhost. Empty when that can't be the reason. The browser reports it like any other failure, so this
 * can only say that it is possible.
 */
export function insecureBlockNote(url: string): string {
  return location.protocol === 'https:' && url.startsWith('http:')
    ? 'Safari always blocks this connection, because this site is https and that address is http. Use Chrome, or run the Orrery itself on your machine (npm run dev).'
    : '';
}

/** What to check after connectCompanion() found nothing. Plain text. */
export function connectHelp(): string {
  return `Check that npm run node is running and that your browser allows this site to reach the local network. ${insecureBlockNote(getCompanionUrl())}`.trim();
}

/**
 * Banner for a planet: live (green) or fallback (neutral) with a button that connects. After a successful connect, main.ts
 * mounts the planet again, so it picks the real server up.
 */
export function companionBanner(c: Companion | null, demoId: string, fallbackNote: string): HTMLElement {
  const live = hasDemo(c, demoId);
  const err = c?.demos.find((d) => d.id === demoId)?.error;
  const d = document.createElement('div');
  d.className = `companion-banner ${live ? 'live' : 'fallback'}`;
  if (live) {
    d.innerHTML = `<span class="dot"></span><b>Live</b> — talking to the real server in the Node companion at <code>${c!.base.replace(/^https?:\/\//, '')}</code>. <a href="#/settings">settings</a>`;
    return d;
  }
  d.innerHTML = `<span class="dot"></span><b>In-page stand-in</b> — ${fallbackNote} `
    + (c
      ? `<div class="err">companion is up but this demo failed to mount${err ? `: ${err.split('\n')[0]}` : ''}</div>`
      : `To use the real server, run <code>npm run node</code> in the repo, then connect. <a href="#/settings">settings</a>
        <div class="connect"><button type="button" class="btn" data-companion-connect>Connect to companion</button> <span class="note" role="status">${CONNECT_HINT}</span></div>`);
  const btn = d.querySelector<HTMLButtonElement>('[data-companion-connect]');
  btn?.addEventListener('click', async () => {
    const note = d.querySelector<HTMLElement>('.note')!;
    btn.disabled = true;
    note.textContent = 'Connecting… answer your browser if it asks about the local network.';
    if (await connectCompanion()) return; // the planet is mounted again
    btn.disabled = false;
    note.textContent = `No answer from ${getCompanionUrl()}. ${connectHelp()}`;
  });
  return d;
}
