import type { Playground } from '../registry';
import { string as httpString } from '@johnhenry/http-converter';
// leserve/compose, /auth, /body and /test-harness are plain, dependency-free
// .mjs subpaths with no shipped .d.ts, and (per AGENTS.md) this room can't add
// a repo-wide ambient-types file just for these four imports — a declare
// module block here would try to "augment" an already-untyped module, which
// TS rejects (TS2665), so each import is individually ignored and the
// helpers are used through the typed wrappers below instead of bare `any`.
// @ts-expect-error — no .d.ts shipped for this subpath; see comment above.
import { compose } from '@johnhenry/leserve/compose';
// @ts-expect-error — no .d.ts shipped for this subpath; see comment above.
import { basicAuth, bearerAuth, apiKeyAuth } from '@johnhenry/leserve/auth';
// @ts-expect-error — no .d.ts shipped for this subpath; see comment above.
import { json as leJson, text as leText, form as leForm, buffer as leBuffer, respond as leRespond, redirect as leRedirect, error as leError } from '@johnhenry/leserve/body';
// @ts-expect-error — no .d.ts shipped for this subpath; see comment above.
import { testHandler } from '@johnhenry/leserve/test-harness';
// @ts-expect-error — no .d.ts shipped for this subpath; see comment above.
import { setTrailers, getTrailers } from '@johnhenry/leserve/trailers';
import { probeCompanion, hasDemo, companionBanner, type Companion } from '../companion';
import { handoffButton } from '../bus';
import { readState, writeState, copyLink, linkCode } from '../state';
import './leserve.css';

type LeHandler = (request: Request, context?: unknown) => unknown;
type LeMiddleware = (next: LeHandler) => LeHandler;
const composeTyped = compose as (...fns: [...LeMiddleware[], LeHandler]) => LeHandler;
const basicAuthTyped = basicAuth as (validate: (username: string, password: string, request: Request) => boolean | Promise<boolean>) => LeMiddleware;
const bearerAuthTyped = bearerAuth as (validate: (token: string, request: Request) => boolean | Promise<boolean>) => LeMiddleware;
const apiKeyAuthTyped = apiKeyAuth as (validate: (key: string, request: Request) => boolean | Promise<boolean>, options?: { header?: string }) => LeMiddleware;
const leJsonTyped = leJson as (request: Request, options?: { limit?: number }) => Promise<unknown>;
const leTextTyped = leText as (request: Request, options?: { limit?: number }) => Promise<string>;
const leFormTyped = leForm as (request: Request) => Promise<FormData>;
const leBufferTyped = leBuffer as (request: Request) => Promise<ArrayBuffer>;
const leRespondTyped = leRespond as (data: unknown, options?: { status?: number; headers?: Record<string, string> }) => Response;
const leRedirectTyped = leRedirect as (url: string, status?: number) => Response;
const leErrorTyped = leError as (message: string, status?: number) => Response;
interface LeTestClient {
  (path: string, options?: RequestInit): Promise<unknown>;
  get(path: string, headers?: HeadersInit): Promise<unknown>;
  head(path: string, headers?: HeadersInit): Promise<unknown>;
  post(path: string, body?: unknown, headers?: HeadersInit): Promise<unknown>;
  put(path: string, body?: unknown, headers?: HeadersInit): Promise<unknown>;
  patch(path: string, body?: unknown, headers?: HeadersInit): Promise<unknown>;
  delete(path: string, headers?: HeadersInit): Promise<unknown>;
}
const getTrailersTyped = getTrailers as (response: Response) => Promise<HeadersInit> | undefined;
const testHandlerTyped = testHandler as (handler: LeHandler, options?: { base?: string; context?: unknown }) => LeTestClient;

/**
 * Leserve Wire — an editor for a `(request) => Response` handler, the one
 * API leserve ships (`serve()`, Deno.serve-shaped, Node-only). A request
 * composer sends a Request at the handler; a response viewer shows status,
 * headers, body and timing; a "wire view" renders the raw HTTP/1.1 text for
 * both, reusing @johnhenry/http-converter's `string` module — it accepts a
 * *real* Request/Response object directly, so the exact objects this planet
 * builds/receives are what get serialized, not a re-derived approximation.
 *
 * Two run modes:
 *  - Live (companion up, server/demos/leserve.mjs mounted ok): the handler
 *    source is POSTed to the companion (localhost:7777) which hot-swaps it
 *    into a REAL leserve serve() on its own port, 7778; this planet then does
 *    a real cross-origin fetch() to it — actual Node, actual sockets.
 *  - Fallback: the handler source is compiled in-page with `new Function`
 *    and invoked directly against a constructed Request — no server, no
 *    socket, but the same handler shape and the same wire-text rendering.
 */

const LESERVE_PORT = 7778;

interface Preset {
  id: string;
  name: string;
  method: string;
  path: string;
  headers: string;
  body: string;
  src: string;
  note: string;
  /** Always runs through the in-page evaluator, even when the companion is live — see the
   *  "Composed middleware" preset below (and the ones after it), whose source calls leserve
   *  helpers that only this planet's compiler (compileHandler) injects; the companion's own hot-swap
   *  compiler (server/demos/leserve.mjs) only injects Request/Response/Headers/URL. */
  alwaysInPage?: boolean;
}

const PRESETS: Preset[] = [
  {
    id: 'hello',
    name: 'Hello + headers echo',
    method: 'GET',
    path: '/',
    headers: 'x-orrery: leserve-room',
    body: '',
    note: 'The README\'s "Hello, World!" example, plus an echo of every header the request arrived with — proof the handler sees the real Headers object leserve (or this in-page evaluator) built for it.',
    src: `(request) => {
  const headers = {};
  for (const [key, value] of request.headers) headers[key] = value;
  return new Response(JSON.stringify({
    message: "Hello, World!",
    method: request.method,
    url: request.url,
    headers,
  }, null, 2), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}`,
  },
  {
    id: 'jsonapi',
    name: 'JSON API + method switch',
    method: 'GET',
    path: '/items',
    headers: '',
    body: '{"name":"a new item"}',
    note: 'One handler, dispatched on request.method: GET lists, POST creates (201), DELETE removes (204 — no body), anything else gets a 405 with an Allow header. Flip the Method select and re-send.',
    src: `(request) => {
  switch (request.method) {
    case "GET":
      return new Response(JSON.stringify({ items: ["alpha", "beta", "gamma"] }), {
        headers: { "content-type": "application/json" },
      });
    case "POST":
      return new Response(JSON.stringify({ created: true, at: Date.now() }), {
        status: 201,
        headers: { "content-type": "application/json" },
      });
    case "DELETE":
      return new Response(null, { status: 204 });
    default:
      return new Response(JSON.stringify({ error: "method not allowed" }), {
        status: 405,
        headers: { "content-type": "application/json", allow: "GET, POST, DELETE" },
      });
  }
}`,
  },
  {
    id: 'streaming',
    name: 'Streaming response',
    method: 'GET',
    path: '/ticks',
    headers: '',
    body: '',
    note: 'The Response body is a ReadableStream that enqueues a chunk every ~350ms and closes after five. Watch the Response panel fill in live as chunks arrive; the wire view only settles once the stream ends.',
    src: `(request) => {
  let n = 0;
  const stream = new ReadableStream({
    start(controller) {
      const tick = () => {
        controller.enqueue(new TextEncoder().encode(\`tick \${n++} @ \${new Date().toISOString()}\\n\`));
        if (n < 5) setTimeout(tick, 350);
        else controller.close();
      };
      tick();
    },
  });
  return new Response(stream, {
    headers: { "content-type": "text/plain", "x-stream": "ticking" },
  });
}`,
  },
  {
    id: 'redirect',
    name: 'Redirect + status showcase',
    method: 'GET',
    path: '/status?status=201',
    headers: '',
    body: '',
    note: 'A ?status= query controls the code returned from most paths. Try path "/go" for a 307 redirect to "/landed": Live mode fetch()es and auto-follows it (you see the final response), while the in-page evaluator calls the handler directly and shows the raw 307 + Location header.',
    src: `(request) => {
  const url = new URL(request.url);
  const code = Number(url.searchParams.get("status")) || 200;
  if (url.pathname === "/go") {
    return Response.redirect(new URL("/landed", url).toString(), 307);
  }
  return new Response(\`status \${code} from leserve\\npath: \${url.pathname}\`, {
    status: code,
    headers: { "x-showcase": "status" },
  });
}`,
  },
  {
    id: 'throws',
    name: 'Throwing handler',
    method: 'GET',
    path: '/boom',
    headers: '',
    body: '',
    note: 'The handler throws synchronously. leserve\'s serve() wraps every handler call in a try/catch and turns an uncaught throw into a 500 "Internal Server Error" (logging the real error server-side) — the demo companion\'s wrapper mirrors that exactly, and so does the in-page evaluator.',
    src: `(request) => {
  throw new Error("Handler exploded on purpose — this is what an unhandled throw looks like.");
}`,
  },
  {
    id: 'composed',
    name: 'Composed middleware (compose + auth + body)',
    method: 'POST',
    path: '/',
    headers: 'authorization: Bearer orrery-secret',
    body: '{"hello":"secure world"}',
    note: 'compose(), bearerAuth() and json()/respond() are real, dependency-free imports from @johnhenry/leserve/compose, /auth and /body — nothing here is reimplemented. This preset always runs in the in-page evaluator (even with the companion live): the companion\'s handler hot-swap endpoint only compiles a plain (request, context) => Response expression, not one that references extra injected helpers. Remove the Authorization header above to see bearerAuth()\'s real 401.',
    alwaysInPage: true,
    src: `(() => {
  const SECRET = "orrery-secret";
  const requireAuth = bearerAuth(async (token) => token === SECRET);
  const withLogging = (next) => async (request, context) => {
    console.log(\`[leserve] \${request.method} \${new URL(request.url).pathname}\`);
    return next(request, context);
  };
  return compose(
    withLogging,
    requireAuth,
    async (request) => {
      let payload = null;
      try { payload = await json(request); } catch { /* no/invalid JSON body */ }
      return respond({
        ok: true,
        echoed: payload,
        note: "compose() + bearerAuth() + json() + respond(), straight from @johnhenry/leserve.",
      });
    },
  );
})()`,
  },
  {
    id: 'keys',
    name: 'API key + Basic auth',
    method: 'GET',
    path: '/',
    headers: 'x-api-key: orrery-key\nauthorization: Basic b3JyZXJ5OnNlY3JldA==',
    body: '',
    note: 'apiKeyAuth() and basicAuth() composed: a request needs both. The Authorization value is base64 for orrery:secret. Remove either header to see which middleware answers with the 401. Always runs in the in-page evaluator.',
    alwaysInPage: true,
    src: `compose(
  apiKeyAuth((key) => key === "orrery-key"),
  basicAuth((username, password) => username === "orrery" && password === "secret"),
  () => respond({ ok: true }),
)`,
  },
  {
    id: 'limit',
    name: 'Body limit (413)',
    method: 'POST',
    path: '/?limit=32',
    headers: 'content-type: application/json',
    body: '{"message":"this body is longer than thirty-two bytes"}',
    note: 'json(request, { limit }) throws an error with status 413 once the body passes the limit, and serve() turns that into a 413 response. Raise ?limit= in the path, or shorten the body, to get through. Always runs in the in-page evaluator.',
    alwaysInPage: true,
    src: `async (request) => {
  const limit = Number(new URL(request.url).searchParams.get("limit")) || 32;
  return respond({ received: await json(request, { limit }) });
}`,
  },
  {
    id: 'helpers',
    name: 'error() and redirect()',
    method: 'GET',
    path: '/missing',
    headers: '',
    body: '',
    note: 'error(message, status) builds a JSON error response; redirect(url, status) builds an empty response with a Location header. Try the path /old. Always runs in the in-page evaluator.',
    alwaysInPage: true,
    src: `(request) => {
  const { pathname } = new URL(request.url);
  if (pathname === "/old") return redirect("/new", 301);
  return error("Nothing at " + pathname, 404);
}`,
  },
  {
    id: 'trailers',
    name: 'Trailers',
    method: 'GET',
    path: '/',
    headers: '',
    body: '',
    note: 'setTrailers() attaches headers that serve() sends after the body; here the count is only known once the body has been produced. A browser fetch() cannot read HTTP trailers, so this preset always runs in the in-page evaluator, which reads them back with getTrailers().',
    alwaysInPage: true,
    src: `() => {
  let resolveTrailers;
  const trailers = new Promise((resolve) => (resolveTrailers = resolve));
  const body = new ReadableStream({
    start(controller) {
      const bytes = new TextEncoder().encode("hello");
      controller.enqueue(bytes);
      controller.close();
      resolveTrailers({ "x-byte-count": String(bytes.length) });
    },
  });
  const response = new Response(body);
  setTrailers(response, trailers);
  return response;
}`,
  },
];

interface RoomState {
  preset: string;
  method: string;
  path: string;
  headers: string;
  body: string;
  src: string;
  [key: string]: string;
}

function defaultsFor(preset: Preset): RoomState {
  return { preset: preset.id, method: preset.method, path: preset.path, headers: preset.headers, body: preset.body, src: preset.src };
}

function parseHeaderLines(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split('\n')) {
    const raw = line.trim();
    if (!raw) continue;
    const i = raw.indexOf(':');
    if (i < 0) continue;
    out[raw.slice(0, i).trim()] = raw.slice(i + 1).trim();
  }
  return out;
}

/** Compile handler source (an arrow/function expression, or an IIFE for the
 *  "Composed middleware" preset) with `new Function`. Real, dependency-free
 *  @johnhenry/leserve helpers (compose/basicAuth/bearerAuth/apiKeyAuth from
 *  /compose and /auth, json/text/form/buffer/respond/redirect/error from
 *  /body) are injected alongside the usual Request/Response/Headers/URL so
 *  presets can call them as bare identifiers, exactly as a real leserve app
 *  would after `import { compose } from "leserve/compose"`. A local dev
 *  tool by design — see AGENTS.md / PLAN.md Phase 4. */
function compileHandler(src: string): (request: Request, context: unknown) => unknown {
  // eslint-disable-next-line no-new-func
  const factory = new Function(
    'Request', 'Response', 'Headers', 'URL',
    'compose', 'basicAuth', 'bearerAuth', 'apiKeyAuth',
    'json', 'text', 'form', 'buffer', 'respond', 'redirect', 'error', 'setTrailers',
    `"use strict"; return (\n${src}\n);`,
  );
  const fn = factory(
    Request, Response, Headers, URL,
    compose, basicAuth, bearerAuth, apiKeyAuth,
    leJson, leText, leForm, leBuffer, leRespond, leRedirect, leError, setTrailers,
  );
  if (typeof fn !== 'function') throw new Error('Handler source must evaluate to a function: (request, context) => Response');
  const handler = fn as (request: Request, context: unknown) => unknown;
  return (request, context) => handler(withBodyStream(request), context);
}

/**
 * Firefox has no Request.prototype.body. leserve's json()/text() with a `limit` read `request.body` as a stream (Node,
 * Deno, Bun and the other browsers have it) and take a missing one for an empty body, so there a limited body parsed as
 * '' instead of being measured. Where the property is missing, give the request a stream over a copy of its bytes.
 */
function withBodyStream(request: Request): Request {
  if (!(request instanceof Request) || 'body' in Request.prototype || request.method === 'GET' || request.method === 'HEAD') return request;
  const copy = request.clone();
  let stream: ReadableStream<Uint8Array> | undefined;
  Object.defineProperty(request, 'body', {
    configurable: true,
    get: () => (stream ??= new ReadableStream<Uint8Array>({
      async start(controller) {
        const bytes = new Uint8Array(await copy.arrayBuffer());
        if (bytes.byteLength) controller.enqueue(bytes);
        controller.close();
      },
    })),
  });
  return request;
}

/** What serve() answers when the handler throws: the error's own 4xx/5xx status and message, else a plain 500. */
function thrownResponse(err: unknown): Response {
  const e = err as { status?: unknown; message?: string } | null;
  const status = typeof e?.status === 'number' && Number.isInteger(e.status) && e.status >= 400 && e.status <= 599 ? e.status : 500;
  console.error('[leserve] handler threw:', err);
  return new Response(status === 500 ? 'Internal Server Error' : e?.message || 'Error', { status });
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

interface TestResult { name: string; pass: boolean; detail: string }

/** Runs a tiny suite through @johnhenry/leserve/test-harness's testHandler()
 *  against the in-page compiled handler — no server, no socket, the real
 *  test client. A handler that throws synchronously (the "Throwing handler"
 *  preset) rejects here, because test-harness calls the handler directly
 *  with none of serve()'s try/catch — that's an expected, documented
 *  difference, not a bug, so it's reported as a pass with an explanation
 *  rather than a scary failure. */
async function runTestSuite(
  handler: (request: Request, context: unknown) => unknown,
  activePresetId: string,
  composerRequest: { method: string; path: string; headers: Record<string, string>; body?: string },
): Promise<TestResult[]> {
  const app = testHandlerTyped(handler);
  const results: TestResult[] = [];

  const check = async (name: string, run: () => Promise<unknown>) => {
    try {
      const res = await run();
      const ok = res instanceof Response;
      const status = ok ? `${(res as Response).status} ${(res as Response).statusText || ''}`.trim() : '';
      results.push({ name, pass: ok, detail: ok ? `→ ${status}` : 'did not resolve to a Response' });
    } catch (err) {
      const expected = activePresetId === 'throws' || (activePresetId === 'limit' && (err as { status?: number })?.status === 413);
      results.push({
        name,
        pass: expected,
        detail: expected
          ? `threw as expected — test-harness invokes the handler directly, without serve()'s try/catch (which would turn this into a 500): ${(err as Error)?.message ?? err}`
          : `threw unexpectedly: ${(err as Error)?.message ?? err}`,
      });
    }
  };

  await check('GET / responds', () => app.get('/'));
  await check(`${composerRequest.method} ${composerRequest.path} (current composer request)`, () =>
    app(composerRequest.path, { method: composerRequest.method, headers: composerRequest.headers, body: composerRequest.body }));

  return results;
}

const playground: Playground = {
  id: 'leserve',
  title: 'Leserve Wire',
  pkg: '@johnhenry/leserve',
  hue: 223,
  blurb: 'One API: serve(). A plain (Request) => Response handler, Deno-shaped, on real Node when the companion runs.',
  docs: 'https://opensource.johnhenry.me/leserve/',

  async mount(host) {
    host.classList.add('pg-leserve');
    let disposed = false;
    let inflight: AbortController | null = null;

    const first = PRESETS[0];
    const initial = readState<RoomState>(defaultsFor(first));
    let preset = PRESETS.find((p) => p.id === initial.preset) ?? first;
    // Handler source that came with the link and is not a preset's is not compiled (or sent to the companion) until Send or Run tests.
    const gate = linkCode(PRESETS.map((p) => p.src), [initial.src], null, 'Send');

    host.innerHTML = `
      <div id="banner"></div>
      <div class="lsv-toolbar">
        <label class="field"><span>Preset</span>
          <select id="preset">${PRESETS.map((p) => `<option value="${p.id}">${p.name}</option>`).join('')}</select>
        </label>
        <button class="btn" id="reset-btn" type="button">Reset to preset</button>
        <button class="btn" id="link-btn" type="button">Copy link</button>
        <span class="stat" id="target-stat"></span>
      </div>
      <p class="lsv-note" id="note"></p>
      <div class="grid-2">
        <div class="panel">
          <h3>Handler source <span class="chip">(request, context) =&gt; Response</span></h3>
          <textarea class="code" id="src-input" spellcheck="false"></textarea>
          <h3>Request</h3>
          <div class="lsv-req-row">
            <label class="field"><span>Method</span>
              <select id="method-input">${['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => `<option value="${m}">${m}</option>`).join('')}</select>
            </label>
            <label class="field lsv-path"><span>Path</span><input id="path-input" spellcheck="false" /></label>
          </div>
          <label class="field"><span>Headers (one per line, "name: value")</span>
            <textarea class="code" id="headers-input" spellcheck="false" rows="3"></textarea>
          </label>
          <label class="field"><span>Body</span>
            <textarea class="code" id="body-input" spellcheck="false" rows="4"></textarea>
          </label>
          <button class="btn primary" id="send-btn" type="button">Send ▸</button>
        </div>
        <div class="panel">
          <h3>Response <span class="stat" id="timing-stat"></span></h3>
          <div class="lsv-status" id="status-line"></div>
          <pre class="code" id="resp-headers"></pre>
          <pre class="code" id="resp-body">(no request sent yet)</pre>
          <div id="resp-handoff"></div>
        </div>
      </div>
      <div class="panel lsv-wire">
        <h3>Wire view <span class="chip">raw HTTP/1.1</span></h3>
        <div class="grid-2">
          <div><div class="stat">Request</div><pre class="code" id="wire-req"></pre></div>
          <div><div class="stat">Response</div><pre class="code" id="wire-res"></pre></div>
        </div>
      </div>
      <div class="panel lsv-ws">
        <h3>WebSocket echo <span class="chip">onWebSocket()</span></h3>
        <p class="lsv-note" id="ws-note"></p>
        <div class="lsv-ws-row">
          <button class="btn" id="ws-connect" type="button">Connect</button>
          <input id="ws-input" value="hello" spellcheck="false" aria-label="WebSocket message" />
          <button class="btn" id="ws-send" type="button">Send message</button>
        </div>
        <pre class="code" id="ws-log" aria-live="polite">(not connected)</pre>
      </div>
      <div class="panel lsv-tests">
        <h3>In-room tests <span class="chip">leserve/test-harness</span></h3>
        <p class="lsv-note">Runs <code>testHandler(handler)</code> from <code>@johnhenry/leserve/test-harness</code> directly
        against the in-page compiled handler above — no server, no socket, the real test client leserve ships for
        testing handlers.</p>
        <button class="btn" id="tests-run" type="button">▶ Run tests</button>
        <div class="lsv-test-results" id="tests-results"></div>
      </div>
    `;

    const q = <T extends HTMLElement>(sel: string) => host.querySelector(sel) as T;
    const banner = q<HTMLDivElement>('#banner');
    const presetSel = q<HTMLSelectElement>('#preset');
    const note = q<HTMLParagraphElement>('#note');
    const srcInput = q<HTMLTextAreaElement>('#src-input');
    const methodInput = q<HTMLSelectElement>('#method-input');
    const pathInput = q<HTMLInputElement>('#path-input');
    const headersInput = q<HTMLTextAreaElement>('#headers-input');
    const bodyInput = q<HTMLTextAreaElement>('#body-input');
    const sendBtn = q<HTMLButtonElement>('#send-btn');
    const resetBtn = q<HTMLButtonElement>('#reset-btn');
    const linkBtn = q<HTMLButtonElement>('#link-btn');
    const targetStat = q<HTMLSpanElement>('#target-stat');
    const timingStat = q<HTMLSpanElement>('#timing-stat');
    const statusLine = q<HTMLDivElement>('#status-line');
    const respHeaders = q<HTMLPreElement>('#resp-headers');
    const respBody = q<HTMLPreElement>('#resp-body');
    const respHandoff = q<HTMLDivElement>('#resp-handoff');
    const wireReq = q<HTMLPreElement>('#wire-req');
    const wireRes = q<HTMLPreElement>('#wire-res');
    const testsRunBtn = q<HTMLButtonElement>('#tests-run');
    const testsResultsEl = q<HTMLDivElement>('#tests-results');

    let lastResponseHeaders: Array<{ name: string; value: string }> = [];
    respHandoff.appendChild(handoffButton({
      from: 'leserve',
      to: 'fields',
      kind: 'har-headers',
      label: 'Send response headers to Header Fields',
      getPayload: () => lastResponseHeaders,
    }));

    function fill(s: RoomState) {
      presetSel.value = s.preset;
      srcInput.value = s.src;
      methodInput.value = s.method;
      pathInput.value = s.path;
      headersInput.value = s.headers;
      bodyInput.value = s.body;
      note.textContent = PRESETS.find((p) => p.id === s.preset)?.note ?? '';
    }
    fill(initial);

    function currentState(): RoomState {
      return {
        preset: presetSel.value,
        method: methodInput.value,
        path: pathInput.value,
        headers: headersInput.value,
        body: bodyInput.value,
        src: srcInput.value,
      };
    }
    function persist() {
      writeState(currentState(), defaultsFor(preset));
    }

    let companion: Companion | null = null;
    let live = false;

    const wsNote = q<HTMLParagraphElement>('#ws-note');
    const wsConnect = q<HTMLButtonElement>('#ws-connect');
    const wsInput = q<HTMLInputElement>('#ws-input');
    const wsSend = q<HTMLButtonElement>('#ws-send');
    const wsLog = q<HTMLPreElement>('#ws-log');
    let socket: WebSocket | null = null;
    let wsLines: string[] = [];
    function wsSay(line: string) {
      wsLines = [...wsLines, line].slice(-20);
      wsLog.textContent = wsLines.join('\n');
    }
    function renderWs() {
      const state = socket?.readyState;
      wsConnect.disabled = !live;
      wsConnect.textContent = state === WebSocket.OPEN || state === WebSocket.CONNECTING ? 'Disconnect' : 'Connect';
      wsSend.disabled = state !== WebSocket.OPEN;
      wsNote.textContent = live
        ? `The companion wraps its handler in onWebSocket(), so upgrade requests to :${LESERVE_PORT} are echoed back and everything else reaches your handler.`
        : 'WebSocket upgrades need a real Node server. Start the companion to use this panel.';
    }
    wsConnect.addEventListener('click', () => {
      if (socket && socket.readyState <= WebSocket.OPEN) { socket.close(); return; }
      const ws = new WebSocket(`ws://localhost:${LESERVE_PORT}/`);
      socket = ws;
      ws.addEventListener('open', () => { wsSay('open'); renderWs(); });
      ws.addEventListener('message', (e) => wsSay(`< ${String(e.data)}`));
      ws.addEventListener('close', () => { wsSay('closed'); renderWs(); });
      renderWs();
    });
    const wsSubmit = () => {
      if (socket?.readyState !== WebSocket.OPEN) return;
      wsSay(`> ${wsInput.value}`);
      socket.send(wsInput.value);
    };
    wsSend.addEventListener('click', wsSubmit);
    wsInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') wsSubmit(); });

    function renderBanner() {
      banner.innerHTML = '';
      banner.appendChild(
        companionBanner(
          companion,
          'leserve',
          'runs your handler right here with a constructed Request — no real Node socket, no real HTTP/1.1 wire; the raw text below is synthesized by @johnhenry/http-converter instead of captured off the network.',
        ),
      );
      targetStat.textContent = live ? `→ real leserve on :${LESERVE_PORT}` : '→ in-page evaluator';
    }

    async function refreshCompanion() {
      companion = await probeCompanion();
      live = hasDemo(companion, 'leserve');
      renderBanner();
      renderWs();
    }

    async function run() {
      inflight?.abort(); // a newer run (a preset change mid-stream, say) replaces the one in flight
      const ctl = new AbortController();
      inflight = ctl;
      sendBtn.disabled = true;
      statusLine.innerHTML = '<span class="stat">running…</span>';
      respHeaders.textContent = '';
      respBody.textContent = '';
      wireReq.textContent = '';
      wireRes.textContent = '';
      timingStat.textContent = '';

      try {
        const method = methodInput.value;
        const path = pathInput.value.trim() || '/';
        const headerObj = parseHeaderLines(headersInput.value);
        const body = ['GET', 'HEAD'].includes(method) ? undefined : bodyInput.value || undefined;
        const src = srcInput.value;
        const useLive = live && !preset.alwaysInPage;
        targetStat.textContent = useLive
          ? `→ real leserve on :${LESERVE_PORT}`
          : preset.alwaysInPage
            ? '→ in-page evaluator (uses leserve/compose+auth+body directly; the companion hot-swap only compiles a plain handler expression)'
            : '→ in-page evaluator';

        const url = useLive
          ? `http://localhost:${LESERVE_PORT}${path}`
          : `https://leserve.playground.local${path}`;
        const req = new Request(url, { method, headers: headerObj, body });

        const t0 = performance.now();
        let res: Response;

        if (useLive) {
          const swap = await fetch(`${companion!.base}/leserve/handler`, {
            method: 'POST',
            body: src,
            signal: ctl.signal,
          }).catch((e) => {
            throw new Error(`Could not reach the companion to sync the handler: ${(e as Error).message}`);
          });
          if (!swap.ok) {
            const j = await swap.json().catch(() => null);
            throw new Error(`Companion rejected the handler source:\n${j?.error ?? swap.statusText}`);
          }
          res = await fetch(req.clone(), { signal: ctl.signal });
        } else {
          const handler = compileHandler(src);
          let out: unknown;
          try {
            out = await handler(req.clone(), { remoteAddress: '127.0.0.1 (in-page)', raw: null, state: new Map() });
          } catch (e) {
            out = thrownResponse(e);
          }
          if (!(out instanceof Response)) throw new Error('Handler must return a Response (or a Promise of one).');
          res = out;
        }
        const t1 = performance.now();
        if (ctl.signal.aborted) return;

        statusLine.innerHTML = `<span class="lsv-code s${Math.floor(res.status / 100) || 0}">${res.status}</span><span>${res.statusText || ''}</span>`;

        const hlines: string[] = [];
        lastResponseHeaders = [];
        res.headers.forEach((v, k) => { hlines.push(`${k}: ${v}`); lastResponseHeaders.push({ name: k, value: v }); });
        respHeaders.textContent = hlines.length ? hlines.join('\n') : '(no headers)';

        // Kick off the wire-text renders (both clone before any body is
        // read elsewhere) and the live body read in parallel — the
        // streaming preset's body trickles in over ~1.7s while the wire
        // view (which awaits the *whole* body) settles once it closes.
        const reqWirePromise = httpString.stringifyRequest(req.clone());
        const resWirePromise = httpString.stringifyResponse(res.clone());

        const bodyClone = res.clone();
        if (bodyClone.body) {
          const reader = bodyClone.body.getReader();
          const decoder = new TextDecoder();
          let acc = '';
          respBody.textContent = '';
          // eslint-disable-next-line no-constant-condition
          while (true) {
            const { done, value } = await reader.read();
            if (ctl.signal.aborted) return;
            if (done) break;
            acc += decoder.decode(value, { stream: true });
            respBody.textContent = acc;
          }
          if (!acc) respBody.textContent = '(empty body)';
        } else {
          respBody.textContent = '(no body)';
        }

        wireReq.textContent = await reqWirePromise;
        wireRes.textContent = await resWirePromise;

        const trailers = await getTrailersTyped(res);
        if (ctl.signal.aborted) return;
        if (trailers) new Headers(trailers).forEach((v, k) => { respHeaders.textContent += `\n(trailer) ${k}: ${v}`; });
      } catch (err) {
        if (ctl.signal.aborted) return;
        statusLine.innerHTML = '<span class="lsv-code s5">ERR</span>';
        respBody.textContent = `${(err as Error)?.message ?? err}`;
      } finally {
        if (!ctl.signal.aborted) sendBtn.disabled = false;
      }
    }

    function applyPreset(id: string) {
      const p = PRESETS.find((pp) => pp.id === id) ?? PRESETS[0];
      preset = p;
      fill(defaultsFor(p));
      persist();
      gate.release();
      run();
    }

    presetSel.addEventListener('change', () => applyPreset(presetSel.value));
    resetBtn.addEventListener('click', () => applyPreset(preset.id));
    linkBtn.addEventListener('click', async () => {
      await copyLink();
      const orig = linkBtn.textContent;
      linkBtn.textContent = 'copied ✓';
      setTimeout(() => {
        if (!disposed) linkBtn.textContent = orig;
      }, 1200);
    });
    sendBtn.addEventListener('click', () => {
      persist();
      gate.release();
      run();
    });
    for (const inputEl of [methodInput, pathInput, headersInput, bodyInput, srcInput]) {
      inputEl.addEventListener('input', persist);
    }

    async function runTests() {
      testsRunBtn.disabled = true;
      testsResultsEl.innerHTML = '<p class="stat">running…</p>';
      try {
        const handler = compileHandler(srcInput.value);
        const method = methodInput.value;
        const path = pathInput.value.trim() || '/';
        const headerObj = parseHeaderLines(headersInput.value);
        const body = ['GET', 'HEAD'].includes(method) ? undefined : bodyInput.value || undefined;
        const results = await runTestSuite(handler, preset.id, { method, path, headers: headerObj, body });
        testsResultsEl.innerHTML = results.map((r) => `
          <div class="lsv-test-row ${r.pass ? 'pass' : 'fail'}">
            <span class="lsv-test-dot"></span>
            <span class="lsv-test-name">${escapeHtml(r.name)}</span>
            <span class="lsv-test-detail">${escapeHtml(r.detail)}</span>
          </div>`).join('');
      } catch (err) {
        testsResultsEl.innerHTML = `<div class="lsv-test-row fail"><span class="lsv-test-dot"></span><span class="lsv-test-name">compile handler</span><span class="lsv-test-detail">${escapeHtml((err as Error)?.message ?? String(err))}</span></div>`;
      } finally {
        testsRunBtn.disabled = false;
      }
    }
    testsRunBtn.addEventListener('click', () => { gate.release(); void runTests(); });

    await refreshCompanion();
    if (disposed) return;
    if (gate.held) srcInput.before(gate.notice);
    else run(); // impressive zero-input default state

    return () => {
      disposed = true;
      inflight?.abort();
      socket?.close();
    };
  },
};

export default playground;
