import type { Playground } from '../registry';
import * as http from '@johnhenry/http-converter';
import type { HttpRequest, HttpResponse, HarEntry } from '@johnhenry/http-converter';
import { attemptParse, bareType, formatBareValue, TYPE_LABEL, type FType, type AnyItem } from './fields';
import { handoffButton, receive, handoffBanner } from '../bus';
import { readState, writeState, copyLink, linkCode } from '../state';
import './converter.css';

// Issue #4 (subpath exports untyped, `allFormats()` undeclared) is fixed as
// of 0.0.1: `allFormats()` is now declared on the typed root export, so this
// planet calls it directly instead of reimplementing it over the subpaths.
const { string: httpString, har, curl, fetch: fetchMod, detectType, allFormats, body: bodyMod, random } = http;

// ---------------------------------------------------------------------------
// Format detection
//
// In the release this planet runs (0.0.1), detectType() only classifies strings
// that start with "HTTP/" / a method + "/" / "curl", or plain objects (HAR
// shape vs a bare {method,url} request). This planet layers fetch() source and
// HAR JSON text on top and records *which* heuristic fired so the detection
// panel can quote it. (0.1.0 detects both itself.)
// ---------------------------------------------------------------------------

type Kind = 'http' | 'har' | 'curl' | 'fetch' | 'unknown';

interface Detection {
  kind: Kind;
  reason: string;
}

function detect(raw: string): Detection {
  const text = raw.trim();
  if (!text) return { kind: 'unknown', reason: 'Empty input.' };

  if (text[0] === '{' || text[0] === '[') {
    let obj: unknown;
    try {
      obj = JSON.parse(text);
    } catch (err) {
      return {
        kind: 'unknown',
        reason: `Looks like JSON (starts with "${text[0]}") but JSON.parse failed: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
    if (obj && typeof obj === 'object') {
      const t = detectType(obj as Record<string, unknown>);
      if (t === 'har') {
        return { kind: 'har', reason: 'detectType() classified the parsed JSON as HAR — it has a "startedDateTime"+"request" pair, a "request"+"response"+"timings" triple, or a "log"+"entries" wrapper.' };
      }
      if ('log' in (obj as Record<string, unknown>)) {
        return { kind: 'har', reason: 'Parsed JSON has a top-level "log" key — a full HAR file.' };
      }
      return { kind: 'unknown', reason: 'Valid JSON, but detectType() found no HAR shape ("startedDateTime"/"request"+"response"+"timings"/"log"+"entries") in it.' };
    }
    return { kind: 'unknown', reason: 'Valid JSON but not an object.' };
  }

  if (/^curl\b/i.test(text)) {
    return { kind: 'curl', reason: 'Input starts with the literal word "curl" — the same check curl.toRequest() makes (`/^\\s*curl\\b/i`).' };
  }

  if (/^(await\s+)?fetch\s*\(/.test(text)) {
    return { kind: 'fetch', reason: 'Input starts with a `fetch(` call — this planet evaluates it in a sandboxed function with a mock fetch() to capture the (url, options) arguments, then feeds them to fetch.toRequest().' };
  }

  const t = detectType(text);
  if (t === 'request') {
    return { kind: 'http', reason: 'detectType() matched the request-line pattern `/^[A-Z]+\\s+\\//` — a method followed by a path.' };
  }
  if (t === 'response') {
    return { kind: 'unknown', reason: 'detectType() says this is an HTTP *response* (starts with "HTTP/") — this planet converts requests only. Paste a request line instead.' };
  }
  if (t === 'curl') {
    return { kind: 'curl', reason: 'detectType() matched the "curl" prefix.' };
  }
  return { kind: 'unknown', reason: 'None of detectType()\'s string patterns matched (no "HTTP/" prefix, no "METHOD /path" request line, no "curl" prefix), no JSON, no fetch( call.' };
}

// ---------------------------------------------------------------------------
// fetch()-source parsing — this planet was written before the library had a
// text parser for fetch() code (0.1.0 adds fetch.parse, which the planet does
// not use yet; fetch.toRequest expects real
// (url, options) values, not source text), so this planet evaluates the pasted call in an isolated Function scope with a
// mock fetch injected, capturing its arguments without ever hitting the
// network.
// ---------------------------------------------------------------------------

function parseFetchCode(code: string): { url: string; options: RequestInit } {
  let captured: { url: string; options: RequestInit } | undefined;
  const mockFetch = (url: string, options: RequestInit = {}) => {
    captured = { url, options };
    return Promise.resolve(new Response());
  };
  // eslint-disable-next-line no-new-func
  const runner = new Function('fetch', `"use strict"; return (${code.trim().replace(/^await\s+/, '')});`);
  runner(mockFetch);
  if (!captured) throw new Error('Could not find a fetch(url, options) call to evaluate.');
  return captured;
}

async function fetchCodeToRequest(code: string): Promise<HttpRequest> {
  const { url, options } = parseFetchCode(code);
  return fetchMod.toRequest(url, options);
}

function harToRequest(text: string): HttpRequest {
  const parsed = JSON.parse(text) as HarEntry | { log: { entries: HarEntry[] } };
  const entry: HarEntry = 'log' in parsed ? parsed.log.entries[0] : parsed;
  if (!entry) throw new Error('HAR log has no entries.');
  return har.toRequest(entry);
}

async function parseByKind(kind: Kind, text: string): Promise<HttpRequest> {
  switch (kind) {
    case 'http':
      return httpString.parseRequest(text);
    case 'curl':
      return curl.toRequest(text);
    case 'fetch':
      return fetchCodeToRequest(text);
    case 'har':
      return harToRequest(text);
    default:
      throw new Error('Unrecognized format — see the detection panel below.');
  }
}

// ---------------------------------------------------------------------------
// Presets
// ---------------------------------------------------------------------------

const PRESETS: Record<string, { label: string; text: string }> = {
  jsonPost: {
    label: 'JSON POST + auth',
    text: `POST /api/v1/users HTTP/1.1
Host: api.example.com
Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0
Content-Type: application/json
Accept: application/json

{"name":"Ada Lovelace","role":"admin"}`,
  },
  multipart: {
    label: 'Multipart form',
    text: `POST /upload HTTP/1.1
Host: files.example.com
Content-Type: multipart/form-data; boundary=----WebKitBoundary7MA4YWxkTrZu0gW

------WebKitBoundary7MA4YWxkTrZu0gW
Content-Disposition: form-data; name="title"

Quarterly report
------WebKitBoundary7MA4YWxkTrZu0gW
Content-Disposition: form-data; name="file"; filename="report.pdf"
Content-Type: application/pdf

%PDF-1.4 ...(binary omitted)...
------WebKitBoundary7MA4YWxkTrZu0gW--`,
  },
  getQuery: {
    label: 'GET + query + cookies',
    text: `GET /search?q=orrery&sort=stars&page=2 HTTP/1.1
Host: shop.example.com
Cookie: session=abc123; theme=dark
Accept: text/html`,
  },
  harEntry: {
    label: 'HAR entry (with response)',
    text: JSON.stringify(
      {
        startedDateTime: '2024-01-01T00:00:00.000Z',
        time: 42,
        request: {
          method: 'GET',
          url: 'https://api.example.com/v1/status?verbose=1',
          httpVersion: 'HTTP/1.1',
          cookies: [{ name: 'session', value: 'har-9f8e' }],
          headers: [
            { name: 'Accept', value: 'application/json' },
            { name: 'User-Agent', value: 'orrery-http-converter/1.0' },
          ],
          queryString: [{ name: 'verbose', value: '1' }],
          headersSize: -1,
          bodySize: 0,
        },
        response: {
          status: 200,
          statusText: 'OK',
          httpVersion: 'HTTP/1.1',
          cookies: [],
          headers: [{ name: 'Content-Type', value: 'application/json' }],
          content: { size: 33, mimeType: 'application/json', text: '{"status":"ok","uptime":123456}' },
          redirectURL: '',
          headersSize: -1,
          bodySize: 33,
        },
        cache: {},
        timings: { send: 1, wait: 40, receive: 1 },
      },
      null,
      2,
    ),
  },
  curlCmd: {
    label: 'cURL with -H/-d/-X',
    text: `curl -X POST 'https://api.example.com/v1/orders' \\
  -H 'Content-Type: application/json' \\
  -H 'X-Request-Id: 8f2e1c' \\
  -d '{"item":"widget","qty":3}'`,
  },
  fetchCall: {
    label: 'fetch() with headers',
    text: `fetch("https://api.example.com/v1/comments", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-Client": "orrery"
  },
  body: JSON.stringify({ postId: 42, text: "Nice planet!" })
})`,
  },
  structuredHeaders: {
    label: 'Structured headers (RFC 8941/9651)',
    text: `POST /api/v1/reports HTTP/1.1
Host: api.example.com
Priority: u=1, i
Sec-CH-UA: "Chromium";v="128", "Not(A:Brand";v="24", "Google Chrome";v="128"
Sec-CH-UA-Platform: "macOS"
Sec-CH-UA-Mobile: ?0
Content-Digest: sha-256=:aGVsbG8td29ybGQ=:
Want-Content-Digest: sha-256=10, sha-512=1
Signature-Input: sig1=("@method" "@authority" "content-digest");created=1618884473;keyid="test-key-rsa-pss";alg="rsa-pss-sha512"
Signature: sig1=:aGVsbG8tc2lnbmF0dXJl:
Content-Type: application/json

{"summary":"quarterly numbers"}`,
  },
};

const DEFAULT_PRESET = 'structuredHeaders';

// ---------------------------------------------------------------------------
// Response side: string.parseResponse, har.fromResponse/toResponse,
// fetch.fromResponse, fetch.createMockResponse, body.parseBody.
// ---------------------------------------------------------------------------

const RESPONSE_PRESETS: Record<string, { label: string; text: string }> = {
  jsonOk: {
    label: 'JSON 200',
    text: `HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nCache-Status: ExampleCache; hit; ttl=120\r\n\r\n{"status":"ok","items":["alpha","beta","gamma"]}`,
  },
  redirect: {
    label: '301 redirect',
    text: `HTTP/1.1 301 Moved Permanently\r\nLocation: https://example.com/new-path\r\nContent-Length: 0\r\n\r\n`,
  },
  notFound: {
    label: '404 error',
    text: `HTTP/1.1 404 Not Found\r\nContent-Type: application/json\r\n\r\n{"error":"not found","path":"/missing"}`,
  },
  harEntry: {
    label: 'HAR entry (from request preset)',
    text: PRESETS.harEntry.text,
  },
};
const DEFAULT_RESPONSE_PRESET = 'jsonOk';

type ResponseKind = 'http' | 'har' | 'unknown';
interface ResponseDetection { kind: ResponseKind; reason: string }

function detectResponse(raw: string): ResponseDetection {
  const text = raw.trim();
  if (!text) return { kind: 'unknown', reason: 'Empty input.' };
  if (text[0] === '{') {
    let obj: unknown;
    try {
      obj = JSON.parse(text);
    } catch (err) {
      return { kind: 'unknown', reason: `Looks like JSON but JSON.parse failed: ${err instanceof Error ? err.message : String(err)}` };
    }
    const entry = obj && typeof obj === 'object' && 'log' in (obj as Record<string, unknown>)
      ? ((obj as { log: { entries: HarEntry[] } }).log.entries?.[0])
      : (obj as HarEntry);
    if (entry && typeof entry === 'object' && 'response' in entry) {
      return { kind: 'har', reason: 'Parsed JSON has a HAR entry with a "response" object — converted with har.toResponse().' };
    }
    return { kind: 'unknown', reason: 'Valid JSON, but no HAR "response" object found in it.' };
  }
  if (/^HTTP\/\d/.test(text)) {
    return { kind: 'http', reason: 'Starts with an "HTTP/x.y <code>" status line — parsed with string.parseResponse().' };
  }
  return { kind: 'unknown', reason: 'Not recognized: paste a raw "HTTP/1.1 200 OK ..." response or a HAR entry with a response.' };
}

async function parseResponseByKind(kind: ResponseKind, text: string): Promise<HttpResponse> {
  if (kind === 'http') return httpString.parseResponse(text);
  if (kind === 'har') {
    const parsed = JSON.parse(text) as HarEntry | { log: { entries: HarEntry[] } };
    const entry: HarEntry = 'log' in parsed ? parsed.log.entries[0] : parsed;
    if (!entry?.response) throw new Error('HAR entry has no response.');
    return har.toResponse(entry);
  }
  throw new Error('Unrecognized format — see the detection panel below.');
}

// Credential headers that "send it" leaves out, so a pasted token does not reach the echo service.
const CREDENTIAL_HEADERS = new Set(['authorization', 'proxy-authorization', 'cookie', 'x-api-key']);

function headerValue(headers: Record<string, string | string[]> | undefined, name: string): string {
  if (!headers) return '';
  const v = headers[name] ?? headers[name.toLowerCase()];
  return Array.isArray(v) ? (v[0] ?? '') : (v ?? '');
}

const RESPONSE_OUTPUT_PANES: Array<{ key: 'httpString' | 'har' | 'fetchLike' | 'mock'; label: string }> = [
  { key: 'httpString', label: 'Raw HTTP' },
  { key: 'har', label: 'HAR entry' },
  { key: 'fetchLike', label: 'fetch.fromResponse()' },
  { key: 'mock', label: 'createMockResponse() — real Response' },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

const KIND_LABEL: Record<Kind, string> = {
  http: 'HTTP',
  har: 'HAR',
  curl: 'cURL',
  fetch: 'fetch',
  unknown: '?',
};

const OUTPUT_PANES: Array<{ key: 'httpString' | 'curl' | 'fetchCode' | 'har'; label: string; lang: string }> = [
  { key: 'httpString', label: 'Raw HTTP', lang: 'http' },
  { key: 'curl', label: 'cURL', lang: 'bash' },
  { key: 'fetchCode', label: 'fetch()', lang: 'js' },
  { key: 'har', label: 'HAR entry', lang: 'json' },
];

// ---------------------------------------------------------------------------
// Structured headers panel
//
// Any header on the parsed request whose name is a known RFC 8941/9651
// Structured Field Value scans it through the same Item/List/Dictionary
// cascade the Header Fields planet uses (`attemptParse`, imported from
// ./fields), then renders an inline typed mini-tree with the same
// bareType/formatBareValue/TYPE_LABEL vocabulary that planet uses — this planet
// just wraps it in its own compact DOM/CSS instead of fields.css's, since
// that stylesheet's selectors are scoped under `.pg-fields`.
// ---------------------------------------------------------------------------

const STRUCTURED_HEADER_NAMES = new Set([
  'priority',
  'cache-status',
  'accept-ch',
  'signature-input',
  'signature',
  'proxy-status',
  'content-digest',
  'repr-digest',
  'want-content-digest',
  'want-repr-digest',
  'variants',
  'variant-key',
  'no-vary-search',
]);

function isStructuredHeaderName(name: string): boolean {
  const n = name.toLowerCase();
  // Sec-CH-UA, Sec-CH-UA-Platform, Sec-CH-UA-Mobile, and every other Client
  // Hint request header share this prefix.
  return STRUCTURED_HEADER_NAMES.has(n) || n.startsWith('sec-ch-');
}

interface StructuredHeaderHit {
  name: string;
  value: string;
  attempt: ReturnType<typeof attemptParse>;
}

function detectStructuredHeaders(headers: Record<string, string | string[]>): StructuredHeaderHit[] {
  const hits: StructuredHeaderHit[] = [];
  for (const [name, raw] of Object.entries(headers)) {
    if (!isStructuredHeaderName(name)) continue;
    const value = Array.isArray(raw) ? raw.join(', ') : raw;
    if (!value) continue;
    hits.push({ name, value, attempt: attemptParse(value, 'auto', name) });
  }
  return hits;
}

/** A compact single-header mini-tree — the same recursive shape as the Header
 *  Fields planet's tree, in this planet's own CSS namespace (`cv-shdr-*`). */
function renderMiniNode(item: AnyItem, label: string): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'cv-shdr-node';

  const head = document.createElement('div');
  head.className = 'cv-shdr-head';

  const lbl = document.createElement('span');
  lbl.className = 'cv-shdr-label mono';
  lbl.textContent = label;
  head.appendChild(lbl);

  const isInner = Array.isArray(item.value);
  const t = bareType(item.value);
  const badge = document.createElement('span');
  badge.className = `cv-shdr-badge cv-bd-${t}`;
  badge.textContent = TYPE_LABEL[t] ?? t;
  head.appendChild(badge);

  if (!isInner) {
    const val = document.createElement('span');
    val.className = 'cv-shdr-value mono';
    val.textContent = formatBareValue(item.value);
    head.appendChild(val);
  }
  const paramKeys = Object.keys(item.parameters ?? {});
  if (paramKeys.length) {
    // Rendered as siblings inside `head` (not a separate block below it) so the
    // parameter chips sit inline right after the value instead of dropping to
    // their own line under the item.
    for (const k of paramKeys) {
      const pv = item.parameters[k];
      const pill = document.createElement('span');
      pill.className = `cv-shdr-pill cv-bd-${bareType(pv)}`;
      pill.textContent = `;${k}=${formatBareValue(pv)}`;
      head.appendChild(pill);
    }
  }
  wrap.appendChild(head);

  if (isInner) {
    const inner = document.createElement('div');
    inner.className = 'cv-shdr-inner';
    (item.value as AnyItem[]).forEach((it, i) => inner.appendChild(renderMiniNode(it, `(${i})`)));
    wrap.appendChild(inner);
  }
  return wrap;
}

function renderMiniTree(container: HTMLElement, parsed: unknown, type: FType) {
  container.innerHTML = '';
  if (type === 'item') {
    container.appendChild(renderMiniNode(parsed as AnyItem, 'item'));
  } else if (type === 'list') {
    (parsed as AnyItem[]).forEach((it, i) => container.appendChild(renderMiniNode(it, `[${i}]`)));
  } else {
    const dict = parsed as Record<string, AnyItem>;
    for (const key of Object.keys(dict)) container.appendChild(renderMiniNode(dict[key], key));
  }
}

const playground: Playground = {
  id: 'converter',
  title: 'HTTP Converter',
  pkg: '@johnhenry/http-converter',
  hue: 309,
  blurb: 'Raw HTTP, HAR, cURL and fetch() calls translated into each other, with auto-detection.',
  docs: 'https://opensource.johnhenry.me/http-converter/',
  mount(host) {
    const root = document.createElement('div');
    root.className = 'pg-converter';
    root.innerHTML = `
      <div class="panel cv-bar">
        <div class="cv-presets">
          <span class="stat">presets</span>
          ${Object.entries(PRESETS)
            .map(([id, p]) => `<button class="btn" data-preset="${id}">${escapeHtml(p.label)}</button>`)
            .join('')}
          <button class="btn" data-random type="button" title="Fill with random.randomRequest()">🎲 Random</button>
        </div>
        <button class="btn" data-copy-link type="button" title="Copy a link to this input">Copy link</button>
      </div>

      <div class="panel">
        <h3 class="cv-h">input <span class="chip" data-badge>?</span></h3>
        <textarea class="code" spellcheck="false" data-input></textarea>
        <div class="cv-detect" data-detect></div>
      </div>

      <div class="panel cv-structured">
        <h3 class="cv-h">structured headers <span class="stat">RFC 8941 / 9651</span></h3>
        <div class="cv-shdr-list" data-structured></div>
      </div>

      <div class="cv-grid" data-outputs></div>

      <div class="panel cv-body-inspect">
        <h3 class="cv-h">body inspector <span class="stat">body.parseBody()</span></h3>
        <div class="cv-body-grid" data-body-inspect></div>
      </div>

      <div class="panel cv-response">
        <div class="cv-presets">
          <span class="stat">response presets</span>
          ${Object.entries(RESPONSE_PRESETS)
            .map(([id, p]) => `<button class="btn" data-res-preset="${id}">${escapeHtml(p.label)}</button>`)
            .join('')}
        </div>
        <h3 class="cv-h">response input <span class="chip" data-res-badge>?</span></h3>
        <textarea class="code" spellcheck="false" data-res-input></textarea>
        <div class="cv-detect" data-res-detect></div>
        <div class="cv-grid" data-res-outputs></div>
      </div>

      <div class="panel cv-send">
        <h3 class="cv-h">send it</h3>
        <div class="cv-send-row">
          <label class="field">target
            <select data-endpoint>
              <option value="https://httpbin.org/anything">httpbin.org/anything</option>
              <option value="https://postman-echo.com/post">postman-echo.com/post</option>
            </select>
          </label>
          <button class="btn primary" data-send>Send it →</button>
          <span class="stat" data-send-status></span>
        </div>
        <p class="stat">Runs the <b>fetch()</b> form of the current request against a public echo service (a real network call). The method, headers and body go to that service; <code>Authorization</code>, <code>Proxy-Authorization</code>, <code>Cookie</code> and <code>X-API-Key</code> are removed first. Other secrets, such as a token in another header or in the body, are sent. CORS or network failures are shown, not swallowed.</p>
        <pre class="code" data-send-result hidden></pre>
      </div>

      <div class="panel cv-explain">
        <h3 class="cv-h">what's happening</h3>
        <p><code>@johnhenry/http-converter</code> parses whatever format it recognizes into one canonical
        <code>HttpRequest</code> object (<code>{ method, url, httpVersion, headers, body }</code>), then
        <code>allFormats()</code> renders that same object back out as an HTTP string, a cURL command, a
        <code>fetch()</code> call and a HAR entry — all four, every keystroke. The badge above the input and the
        panel beneath it explain which heuristic decided the input's format; parsing that format into a request is
        this planet's job. It does not use the library's <code>fetch.parse</code> (new in 0.1.0) yet, so here
        that text is evaluated as JavaScript with a stand-in <code>fetch</code> that only records its arguments.
        Text that arrives with a link waits for Run first.</p>
      </div>`;
    host.innerHTML = '';
    host.appendChild(root);

    const $ = <T extends Element>(sel: string) => root.querySelector(sel) as T;
    const ta = $<HTMLTextAreaElement>('[data-input]');
    const badge = $<HTMLElement>('[data-badge]');
    const detectEl = $<HTMLElement>('[data-detect]');
    const structuredEl = $<HTMLElement>('[data-structured]');
    const outputsEl = $<HTMLElement>('[data-outputs]');
    const bodyInspectEl = $<HTMLElement>('[data-body-inspect]');
    const resTa = $<HTMLTextAreaElement>('[data-res-input]');
    const resBadge = $<HTMLElement>('[data-res-badge]');
    const resDetectEl = $<HTMLElement>('[data-res-detect]');
    const resOutputsEl = $<HTMLElement>('[data-res-outputs]');
    const randomBtn = $<HTMLButtonElement>('[data-random]');
    const endpointSel = $<HTMLSelectElement>('[data-endpoint]');
    const sendBtn = $<HTMLButtonElement>('[data-send]');
    const sendStatus = $<HTMLElement>('[data-send-status]');
    const sendResult = $<HTMLPreElement>('[data-send-result]');
    const copyLinkBtn = $<HTMLButtonElement>('[data-copy-link]');

    outputsEl.innerHTML = OUTPUT_PANES.map(
      (p) => `
      <div class="panel cv-pane">
        <h3 class="cv-h">${p.label} <button class="btn cv-copy" data-copy="${p.key}">Copy</button></h3>
        <pre class="code" data-out="${p.key}"></pre>
      </div>`,
    ).join('');

    resOutputsEl.innerHTML = RESPONSE_OUTPUT_PANES.map(
      (p) => `
      <div class="panel cv-pane">
        <h3 class="cv-h">${p.label} <button class="btn cv-copy" data-res-copy="${p.key}">Copy</button></h3>
        <pre class="code" data-res-out="${p.key}"></pre>
      </div>`,
    ).join('');

    let lastRequest: HttpRequest | null = null;
    let lastResponse: HttpResponse | null = null;
    let timer: number | undefined;
    let resTimer: number | undefined;
    let version = 0;
    let resVersion = 0;
    let currentPresetId: string | null = DEFAULT_PRESET;
    let currentResPresetId: string | null = DEFAULT_RESPONSE_PRESET;

    // Deep-linkable state: #/converter?preset=...&text=...&resPreset=...&resText=...
    const linkDefaults = {
      preset: DEFAULT_PRESET,
      text: PRESETS[DEFAULT_PRESET].text,
      resPreset: DEFAULT_RESPONSE_PRESET,
      resText: RESPONSE_PRESETS[DEFAULT_RESPONSE_PRESET].text,
    };

    function persistLinkState() {
      writeState({
        preset: currentPresetId ?? 'custom',
        text: ta.value,
        resPreset: currentResPresetId ?? 'custom',
        resText: resTa.value,
      }, linkDefaults);
    }

    function renderBodyInspect() {
      const reqParsed = lastRequest?.body ? bodyMod.parseBody(lastRequest.body, headerValue(lastRequest.headers, 'content-type')) : null;
      const resParsed = lastResponse?.body ? bodyMod.parseBody(lastResponse.body, headerValue(lastResponse.headers, 'content-type')) : null;
      bodyInspectEl.innerHTML = `
        <div class="cv-body-col">
          <div class="stat">request body${reqParsed ? ` · ${escapeHtml(reqParsed.type)}` : ''}</div>
          <pre class="code">${reqParsed ? escapeHtml(reqParsed.formatted || '(empty)') : '(no request body parsed yet)'}</pre>
        </div>
        <div class="cv-body-col">
          <div class="stat">response body${resParsed ? ` · ${escapeHtml(resParsed.type)}` : ''}</div>
          <pre class="code">${resParsed ? escapeHtml(resParsed.formatted || '(empty)') : '(no response body parsed yet)'}</pre>
        </div>`;
    }

    function schedule(delay = 220) {
      if (timer !== undefined) window.clearTimeout(timer);
      timer = window.setTimeout(run, delay);
    }

    function renderStructuredHeaders(headers: HttpRequest['headers'] | null) {
      structuredEl.innerHTML = '';
      if (!headers) {
        structuredEl.innerHTML = '<p class="stat">Parse a request above to scan its headers.</p>';
        return;
      }
      const hits = detectStructuredHeaders(headers);
      if (!hits.length) {
        structuredEl.innerHTML = '<p class="stat">No RFC 8941 / 9651 structured headers (Priority, Client Hints, Signature-Input, Content-Digest, …) detected in this request.</p>';
        return;
      }
      for (const hit of hits) {
        const row = document.createElement('div');
        row.className = 'cv-shdr-row';

        const head = document.createElement('div');
        head.className = 'cv-shdr-row-head';
        const nameEl = document.createElement('span');
        nameEl.className = 'cv-shdr-name mono';
        nameEl.textContent = hit.name;
        head.appendChild(nameEl);
        const rawEl = document.createElement('span');
        rawEl.className = 'cv-shdr-raw mono';
        rawEl.textContent = hit.value;
        head.appendChild(rawEl);
        row.appendChild(head);

        const treeWrap = document.createElement('div');
        treeWrap.className = 'cv-shdr-tree';
        if (hit.attempt.ok) {
          renderMiniTree(treeWrap, hit.attempt.parsed, hit.attempt.type);
        } else {
          const err = hit.attempt.error;
          const pre = document.createElement('pre');
          pre.className = 'code error';
          pre.textContent = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
          treeWrap.appendChild(pre);
        }
        row.appendChild(treeWrap);

        const openBtn = handoffButton({
          from: 'converter',
          to: 'fields',
          kind: 'header-field',
          label: 'Open in Header Fields',
          getPayload: () => ({ name: hit.name, value: hit.value, type: hit.attempt.ok ? hit.attempt.type : 'auto' }),
        });
        openBtn.classList.add('cv-shdr-open');
        row.appendChild(openBtn);

        structuredEl.appendChild(row);
      }
    }

    function showError(message: string) {
      lastRequest = null;
      for (const p of OUTPUT_PANES) {
        const el = $<HTMLElement>(`[data-out="${p.key}"]`);
        el.className = 'code error';
        el.textContent = message;
      }
      renderStructuredHeaders(null);
      renderBodyInspect();
    }

    // A fetch() call is evaluated to read its arguments. One that came with the link (or a handoff) and is not a preset waits for Run.
    let gate = linkCode([], []);
    const holdIfCode = (text: string) => {
      gate = linkCode(Object.values(PRESETS).map((p) => p.text), detect(text).kind === 'fetch' ? [text] : [], () => schedule(0));
      if (gate.held) ta.before(gate.notice);
    };

    async function run() {
      const myVersion = ++version;
      const text = ta.value;
      const d = detect(text);

      badge.textContent = KIND_LABEL[d.kind];
      badge.dataset.kind = d.kind;
      detectEl.innerHTML = `<p class="stat">${escapeHtml(d.reason)}</p>`;
      persistLinkState();

      if (d.kind === 'unknown') {
        showError(text.trim() ? 'Could not detect a supported format — see the detection panel above.' : 'Nothing to convert yet — paste or pick a preset above.');
        return;
      }
      if (d.kind === 'fetch' && gate.held) {
        showError('Not converted yet: this fetch() call came with the link. Press Run above to evaluate it.');
        return;
      }

      try {
        const request = await parseByKind(d.kind, text);
        if (myVersion !== version) return;
        const formats = await allFormats(request);
        if (myVersion !== version) return;
        lastRequest = request;

        const pretty = { ...formats, har: JSON.stringify(formats.har, null, 2) };
        for (const p of OUTPUT_PANES) {
          const el = $<HTMLElement>(`[data-out="${p.key}"]`);
          el.className = 'code';
          el.textContent = pretty[p.key];
        }
        renderStructuredHeaders(request.headers);
        renderBodyInspect();
      } catch (err) {
        if (myVersion !== version) return;
        showError(err instanceof Error ? `${err.name}: ${err.message}` : String(err));
      }
    }

    function loadPreset(id: string) {
      const preset = PRESETS[id];
      if (!preset) return;
      currentPresetId = id;
      ta.value = preset.text;
      gate.release();
      schedule(0);
    }

    function showResError(message: string) {
      lastResponse = null;
      for (const p of RESPONSE_OUTPUT_PANES) {
        const el = $<HTMLElement>(`[data-res-out="${p.key}"]`);
        el.className = 'code error';
        el.textContent = message;
      }
      renderBodyInspect();
    }

    function scheduleRes(delay = 220) {
      if (resTimer !== undefined) window.clearTimeout(resTimer);
      resTimer = window.setTimeout(runRes, delay);
    }

    async function runRes() {
      const myVersion = ++resVersion;
      const text = resTa.value;
      const d = detectResponse(text);

      resBadge.textContent = d.kind === 'unknown' ? '?' : d.kind.toUpperCase();
      resBadge.dataset.kind = d.kind;
      resDetectEl.innerHTML = `<p class="stat">${escapeHtml(d.reason)}</p>`;
      persistLinkState();

      if (d.kind === 'unknown') {
        showResError(text.trim() ? 'Could not detect a supported response format — see the detection panel above.' : 'Nothing to convert yet — paste or pick a preset above.');
        return;
      }

      try {
        const response = await parseResponseByKind(d.kind, text);
        if (myVersion !== resVersion) return;
        lastResponse = response;

        const rawHttp = await httpString.stringifyResponse(response);
        const harEntry = await har.fromResponse(response, lastRequest ?? null);

        const fetchLike = fetchMod.fromResponse(response) as { ok: boolean; status: number; statusText: string; url: string; redirected: boolean; type: string; headers: Headers };
        const fetchHeaders: Record<string, string> = {};
        fetchLike.headers.forEach((v, k) => { fetchHeaders[k] = v; });
        const fetchLikeText = JSON.stringify(
          { ok: fetchLike.ok, status: fetchLike.status, statusText: fetchLike.statusText, url: fetchLike.url, redirected: fetchLike.redirected, type: fetchLike.type, headers: fetchHeaders },
          null,
          2,
        );

        const mock = fetchMod.createMockResponse(response);
        const mockBody = await mock.clone().text();
        const mockHeaderLines: string[] = [];
        mock.headers.forEach((v, k) => mockHeaderLines.push(`${k}: ${v}`));
        const mockText = `instanceof Response: ${mock instanceof Response}\n${mock.status} ${mock.statusText}\n${mockHeaderLines.join('\n')}\n\n${mockBody || '(empty body)'}`;

        if (myVersion !== resVersion) return;
        const texts: Record<string, string> = { httpString: rawHttp, har: JSON.stringify(harEntry, null, 2), fetchLike: fetchLikeText, mock: mockText };
        for (const p of RESPONSE_OUTPUT_PANES) {
          const el = $<HTMLElement>(`[data-res-out="${p.key}"]`);
          el.className = 'code';
          el.textContent = texts[p.key];
        }
        renderBodyInspect();
      } catch (err) {
        if (myVersion !== resVersion) return;
        showResError(err instanceof Error ? `${err.name}: ${err.message}` : String(err));
      }
    }

    function loadResPreset(id: string) {
      const preset = RESPONSE_PRESETS[id];
      if (!preset) return;
      currentResPresetId = id;
      resTa.value = preset.text;
      scheduleRes(0);
    }

    const onPresetClick = (e: Event) => {
      const target = e.target as HTMLElement;
      const reqBtn = target.closest<HTMLElement>('[data-preset]');
      if (reqBtn) { loadPreset(reqBtn.dataset.preset!); return; }
      const resBtn = target.closest<HTMLElement>('[data-res-preset]');
      if (resBtn) loadResPreset(resBtn.dataset.resPreset!);
    };
    const onInput = () => { currentPresetId = null; schedule(); };
    const onResInput = () => { currentResPresetId = null; scheduleRes(); };

    const onRandom = async () => {
      const req = random.randomRequest() as HttpRequest;
      const text = await httpString.stringifyRequest(req);
      currentPresetId = null;
      ta.value = text;
      schedule(0);
    };

    const onCopyLink = async () => {
      await copyLink();
      const original = copyLinkBtn.textContent;
      copyLinkBtn.textContent = 'Copied!';
      window.setTimeout(() => { copyLinkBtn.textContent = original; }, 1200);
    };

    const onCopyClick = async (e: Event) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-copy]');
      if (!btn) return;
      const key = btn.dataset.copy!;
      const el = $<HTMLElement>(`[data-out="${key}"]`);
      try {
        await navigator.clipboard.writeText(el.textContent ?? '');
        const original = btn.textContent;
        btn.textContent = 'Copied!';
        window.setTimeout(() => { btn.textContent = original; }, 1200);
      } catch {
        btn.textContent = 'Copy failed';
        window.setTimeout(() => { btn.textContent = 'Copy'; }, 1200);
      }
    };

    const onResCopyClick = async (e: Event) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-res-copy]');
      if (!btn) return;
      const key = btn.dataset.resCopy!;
      const el = $<HTMLElement>(`[data-res-out="${key}"]`);
      try {
        await navigator.clipboard.writeText(el.textContent ?? '');
        const original = btn.textContent;
        btn.textContent = 'Copied!';
        window.setTimeout(() => { btn.textContent = original; }, 1200);
      } catch {
        btn.textContent = 'Copy failed';
        window.setTimeout(() => { btn.textContent = 'Copy'; }, 1200);
      }
    };

    const onSend = async () => {
      if (!lastRequest) {
        sendStatus.textContent = 'Nothing valid to send yet.';
        return;
      }
      sendBtn.disabled = true;
      sendStatus.textContent = 'Sending…';
      sendResult.hidden = true;
      try {
        const { url: reqUrl, options } = await fetchMod.fromRequest(lastRequest);
        const target = new URL(endpointSel.value);
        // Preserve the original path/query onto the echo endpoint's own path is
        // pointless (it always echoes whatever it receives) — send straight to
        // the chosen echo endpoint, carrying the converted method/headers/body.
        const headers = new Headers(options.headers);
        const removed = [...headers.keys()].filter((name) => CREDENTIAL_HEADERS.has(name));
        removed.forEach((name) => headers.delete(name));
        const init: RequestInit = { ...options, headers, method: options.method ?? lastRequest.method };
        const res = await fetch(target.toString(), init);
        const bodyText = await res.text();
        sendStatus.textContent = `${res.status} ${res.statusText}${removed.length ? ` · not sent: ${removed.join(', ')}` : ''}`;
        sendResult.hidden = false;
        sendResult.className = res.ok ? 'code' : 'code error';
        let display = bodyText;
        try { display = JSON.stringify(JSON.parse(bodyText), null, 2); } catch { /* not JSON, show raw */ }
        sendResult.textContent = `→ ${reqUrl}\n\n${display}`;
      } catch (err) {
        sendStatus.textContent = 'Failed';
        sendResult.hidden = false;
        sendResult.className = 'code error';
        const msg = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
        sendResult.textContent = `${msg}\n\n(Likely a CORS restriction or network failure — the echo endpoints allow browser CORS, but any corporate proxy or offline state will surface here instead of the response.)`;
      } finally {
        sendBtn.disabled = false;
      }
    };

    root.addEventListener('click', onPresetClick);
    ta.addEventListener('input', onInput);
    resTa.addEventListener('input', onResInput);
    outputsEl.addEventListener('click', onCopyClick);
    resOutputsEl.addEventListener('click', onResCopyClick);
    randomBtn.addEventListener('click', onRandom);
    sendBtn.addEventListener('click', onSend);
    copyLinkBtn.addEventListener('click', onCopyLink);

    // Incoming handoff (e.g. a captured entry from the site-wide HAR
    // recorder's "open in Converter" button) wins over a shareable deep
    // link, which wins over the default preset. A HAR entry carries both a
    // request and a response, so it loads BOTH panels at once.
    const harHandoff = receive<HarEntry>('converter');
    if (harHandoff && harHandoff.kind === 'har-entry') {
      currentPresetId = null;
      currentResPresetId = null;
      const entryText = JSON.stringify(harHandoff.payload, null, 2);
      ta.value = entryText;
      resTa.value = entryText;
      holdIfCode(entryText);
      root.prepend(handoffBanner(harHandoff, `loaded a captured HAR entry: ${escapeHtml(String(harHandoff.payload.request.method))} ${escapeHtml(String(harHandoff.payload.request.url))}`));
      schedule(0);
      scheduleRes(0);
    } else if (location.hash.includes('?')) {
      const s = readState(linkDefaults);
      currentPresetId = PRESETS[s.preset]?.text === s.text ? s.preset : null;
      ta.value = s.text;
      holdIfCode(s.text);
      currentResPresetId = RESPONSE_PRESETS[s.resPreset]?.text === s.resText ? s.resPreset : null;
      resTa.value = s.resText;
      schedule(0);
      scheduleRes(0);
    } else {
      loadPreset(DEFAULT_PRESET);
      loadResPreset(DEFAULT_RESPONSE_PRESET);
    }

    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      if (resTimer !== undefined) window.clearTimeout(resTimer);
      root.removeEventListener('click', onPresetClick);
      ta.removeEventListener('input', onInput);
      resTa.removeEventListener('input', onResInput);
      outputsEl.removeEventListener('click', onCopyClick);
      resOutputsEl.removeEventListener('click', onResCopyClick);
      randomBtn.removeEventListener('click', onRandom);
      sendBtn.removeEventListener('click', onSend);
      copyLinkBtn.removeEventListener('click', onCopyLink);
    };
  },
};

export default playground;
