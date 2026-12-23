import { defineConfig, type Plugin } from 'vite';
import { resolve } from 'node:path';

/**
 * @johnhenry/dialback's Agent/Server are Fetch-shaped and run fine in a browser, but
 * agent.mjs/server.mjs import a few Node modules at module scope (node:events for
 * Agent's base class; ws/http/node:crypto only used by Server#listen and the
 * shared-secret check). Shim them ONLY for importers inside that package.
 *
 * Since dialback 0.0.5, server.mjs also imports @johnhenry/webwire (Node req/res <->
 * Fetch conversion for Server#listen), whose write-web-response.mjs takes `Readable`
 * and `pipeline` from node:stream[/promises]. Those two are only reached by
 * Server#listen, never by the in-page `server.fetch()` path, so they are shimmed
 * for importers inside webwire too.
 */
function dialbackNodeShims(): Plugin {
  const V = '\0dialback-shim:';
  const inPkg = (importer?: string) => !!importer && (importer.includes('/@johnhenry/dialback/') || importer.includes('/@johnhenry/webwire/'));
  const src: Record<string, string> = {
    events: `export default class EventEmitter {
  constructor(){ this._l = new Map(); }
  on(e, f){ (this._l.get(e) || this._l.set(e, []).get(e)).push(f); return this; }
  addListener(e, f){ return this.on(e, f); }
  once(e, f){ const w = (...a) => { this.off(e, w); f(...a); }; return this.on(e, w); }
  off(e, f){ const l = this._l.get(e); if (l) { const i = l.indexOf(f); if (i >= 0) l.splice(i, 1); } return this; }
  removeListener(e, f){ return this.off(e, f); }
  removeAllListeners(e){ e === undefined ? this._l.clear() : this._l.delete(e); return this; }
  emit(e, ...a){ const l = this._l.get(e); if (!l || !l.length) { if (e === 'error') console.warn('[dialback]', a[0]); return false; } for (const f of [...l]) f(...a); return true; }
}
export { EventEmitter };`,
    ws: `const WebSocket = globalThis.WebSocket;
export class WebSocketServer { constructor(){ throw new Error('WebSocketServer is Node-only'); } }
export default WebSocket;`,
    http: `export function createServer(){ throw new Error('http.createServer is Node-only (Server#listen); use server.fetch() instead'); }
export default { createServer };`,
    stream: `export class Readable { static fromWeb(){ throw new Error('node:stream is Node-only (Server#listen)'); } }
export default { Readable };`,
    'stream/promises': `export async function pipeline(){ throw new Error('node:stream/promises is Node-only (Server#listen)'); }
export default { pipeline };`,
    crypto: `export function timingSafeEqual(a, b){ if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0; }
export default { timingSafeEqual };`,
  };
  return {
    name: 'dialback-node-shims',
    enforce: 'pre',
    resolveId(id, importer) {
      if (!inPkg(importer)) return null;
      const bare = id.replace(/^node:/, '');
      return bare in src ? V + bare : null;
    },
    load(id) {
      if (id.startsWith(V)) return src[id.slice(V.length)];
      return null;
    },
  };
}

/**
 * @johnhenry/jth-runtime 0.1.x keeps its output sink in an `AsyncLocalStorage` from `async_hooks`, which no browser has.
 * This stand-in, for importers inside that package only, holds one store at a time: it is set for the length of `run()`,
 * and until the promise `run()` returns settles. Two overlapping `captureOutput()` calls on the main thread would share
 * the later sink. The planet runs one program at a time there, and sandboxed runs load the runtime from esm.sh instead.
 */
function jthNodeShims(): Plugin {
  const V = '\0jth-shim:async_hooks';
  return {
    name: 'jth-node-shims',
    enforce: 'pre',
    resolveId(id, importer) {
      if (id.replace(/^node:/, '') !== 'async_hooks') return null;
      return importer && /[\\/]@johnhenry[\\/]jth-runtime[\\/]/.test(importer) ? V : null;
    },
    load(id) {
      if (id !== V) return null;
      return `export class AsyncLocalStorage {
  #store;
  getStore(){ return this.#store; }
  run(store, fn, ...args){
    const before = this.#store;
    const restore = () => { this.#store = before; };
    this.#store = store;
    let out;
    try { out = fn(...args); } catch (e) { restore(); throw e; }
    if (out && typeof out.then === 'function') return out.finally(restore);
    restore();
    return out;
  }
}
export default { AsyncLocalStorage };`;
    },
  };
}

export default defineConfig({
  // Served at the domain root by default; the docs site builds it with --base=/orrery/ (hash routing, no rewrites needed).
  base: process.env.ORRERY_BASE || '/',
  plugins: [dialbackNodeShims(), jthNodeShims()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 4000,
    // ecmanim's Node-only fallbacks do `await import("@napi-rs/canvas")` (a native
    // .node addon). Never reached in the browser; keep rollup from bundling it.
    rollupOptions: {
      external: [/^@napi-rs\/canvas/],
      // Two pages: the app, and the Untrusted Desk planet's strict-CSP frame (workbench/tt.html), a separate document whose <meta> CSP
      // forbids inline script, so it needs a real built entry under the same base (served at <base>workbench/tt.html).
      input: { main: resolve(__dirname, 'index.html'), 'workbench-tt': resolve(__dirname, 'workbench/tt.html') },
    },
  },
  optimizeDeps: {
    exclude: ['@johnhenry/ecmanim', '@johnhenry/dialback', '@johnhenry/math-grapher'],
    include: ['isomorphic-git', 'buffer', '@johnhenry/laya', '@johnhenry/math-grapher > @modelcontextprotocol/sdk/server/mcp.js', '@johnhenry/math-grapher > zod', '@johnhenry/math-grapher > @johnhenry/math'],
  },
});
