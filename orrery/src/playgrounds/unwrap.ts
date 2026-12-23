import type { Playground } from '../registry';
import { analyze, compareTrees, editable, harRequests, places, redact, rewrap, scan, scanTitle, setFormats, setSchemas, setValue, signer, verifyChain, verifyHash, verifyJwt, type Layer } from '@johnhenry/unwrap';
import { renderDiff, renderTree, toPlain } from '@johnhenry/unwrap/render';
import { readState, writeState, copyLink } from '../state';
import './unwrap.css';

/**
 * Unwrap Decoder: @johnhenry/unwrap, live.
 *
 * `analyze()` names the text and opens every layer inside it, `rewrap()` and `setValue()` rebuild it around an edit,
 * `verifyJwt()` / `verifyChain()` / `verifyHash()` check it, `redact()` / `scan()` run on a log, and `compareTrees()` compares
 * two values. Nothing here decodes anything itself.
 *
 * What people paste can be secret, so only the name of a built-in sample ever goes into the URL.
 */

const ID = 'unwrap';
const KEY = 'orrery-demo-key'; // signs the sample tokens; deliberately not a secret
const DEBOUNCE = 180;

const text64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const url64 = (v: unknown) => text64(new TextEncoder().encode(JSON.stringify(v))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function gzip(s: string): Promise<Uint8Array> {
  return new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
}
async function token(claims: object): Promise<string> {
  const body = `${url64({ alg: 'HS256', typ: 'JWT' })}.${url64(claims)}`;
  return `${body}.${await signer(KEY)(body, 'HS256')}`;
}
const now = () => Math.floor(Date.now() / 1000);

const deflate = async (s: string) => new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
const ago = (s: number) => new Date((now() - s) * 1000).toISOString();
const session = () => token({ iss: 'https://auth.example.test', sub: 'user_4821', role: 'viewer', scope: 'read:orders', iat: now() - 600, exp: now() + 3000 });

const ORDER_PROTO = `syntax = "proto3";
message Order { string id = 1; Status status = 2; repeated string skus = 3; }
enum Status { NEW = 0; PAID = 1; }`;

/** Public, made for this example, and with no private key anywhere. */
const CERTIFICATE = `-----BEGIN CERTIFICATE-----
MIIBvDCCAWOgAwIBAgIUPgXvvyZCTJ+gZk2ctfJvjBfRulswCgYIKoZIzj0EAwIw
LTEVMBMGA1UEAwwMZXhhbXBsZS50ZXN0MRQwEgYDVQQKDAtVbndyYXAgRGVtbzAe
Fw0yNjEyMjIwOTQwNDVaFw0yOTAzMjYwOTQwNDVaMC0xFTATBgNVBAMMDGV4YW1w
bGUudGVzdDEUMBIGA1UECgwLVW53cmFwIERlbW8wWTATBgcqhkjOPQIBBggqhkjO
PQMBBwNCAAQB6i3u040qlIlWgWbHSSID8+x7AcRvL/7rQE8ccoYP+GT7DtGI+s0M
OC06JhCgK5iSD9xepHBQVTWtO/La+BMxo2EwXzAdBgNVHQ4EFgQUIib0FdyODgXC
TwBoX9A6kOCuN1cwDwYDVR0TAQH/BAUwAwEB/zAtBgNVHREEJjAkggxleGFtcGxl
LnRlc3SCDiouZXhhbXBsZS50ZXN0hwR/AAABMAoGCCqGSM49BAMCA0cAMEQCIDSl
UtOoyEC0FYn8KVHiG8yyZF69btkdlx8Dr6gvt+YjAiA++X3T4J5+cpF4tMSvnJ3G
4k4TPdwx80t0gP0DKZ/SUQ==
-----END CERTIFICATE-----`;

interface Sample { label: string; make: () => string | Promise<string>; schema?: string }

/**
 * The examples of unwrap.html, the page the library ships, plus two more. All of it is invented. Everything packed or signed is
 * made when it is picked, by the browser, from the plain values you see here.
 */
const SAMPLES: Record<string, Sample> = {
  login: {
    label: 'login link',
    make: async () => {
      const state = text64(await gzip(JSON.stringify({ return_to: '/orders/118', token: await session(), trace: '0193e7a0-5b7c-7cc3-98c4-dc0c0c07398f' })));
      return `https://app.example.test/callback?state=${encodeURIComponent(state)}&utm_source=newsletter`;
    },
  },
  certificate: { label: 'certificate', make: () => CERTIFICATE },
  log: { label: 'log line', make: async () => `${ago(5400)} WARN refresh failed ip=10.0.0.12 req=f47ac10b-58cc-4372-a567-0e02b2c3d479 token=${await session()}` },
  curl: {
    label: 'curl command',
    make: async () => `curl -X POST 'https://api.example.test/v1/orders?limit=10' \\\n  -H 'Authorization: Bearer ${await session()}' \\\n  -H 'Content-Type: application/json' \\\n  -d '{"sku":"A-118","ship_after":"2027-01-04T09:00:00Z"}'`,
  },
  protobuf: { label: 'protobuf with a schema', schema: ORDER_PROTO, make: () => 'CglvcmRfODgxMjMQARoFQS0xMTgaBUItMjA3' },
  cron: { label: 'cron line', make: () => '30 9 * * 1-5' },
  hidden: { label: 'hidden characters', make: () => 'pay\u200bpal.example.test' },
  saml: {
    label: 'SAML request',
    make: async () => {
      const xml = `<samlp:AuthnRequest xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol" xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion" ID="_8e8dc5f69a98cc4c" Version="2.0" IssueInstant="${ago(120)}" Destination="https://idp.example.test/sso" AssertionConsumerServiceURL="https://app.example.test/acs"><saml:Issuer>https://app.example.test</saml:Issuer></samlp:AuthnRequest>`;
      return `https://idp.example.test/sso?SAMLRequest=${encodeURIComponent(text64(await deflate(xml)))}`;
    },
  },
  stack: {
    label: 'stack trace',
    make: () => `TypeError: Cannot read properties of undefined (reading 'total')
    at format (/srv/shop/node_modules/money/index.js:41:17)
    at renderOrder (/srv/shop/src/orders.js:118:9)
    at async handler (/srv/shop/src/server.js:27:5)`,
  },
  colour: { label: 'colour', make: () => '#14683f' },
  token: { label: 'expired token', make: () => token({ sub: 'grace', scope: 'orders:read', iat: 1700000000, exp: 1700003600 }) },
  several: { label: 'several values', make: () => `3f2504e0-4f89-41d3-9a0c-0305e82c3301\n01ARZ3NDEKTSV4RRFFQ69G5FAV\n${now()}` },
};

const LOG = async () => {
  const packed = btoa(JSON.stringify({ user: 'ada', password: 'hunter2-Zebra' }));
  const old = await token({ sub: 'grace', exp: 1700003600 });
  return `2026-01-01T09:00:00Z start build=3f2504e0-4f89-41d3-9a0c-0305e82c3301
2026-01-01T09:00:02Z connect db_password=hunter2-Zebra
2026-01-01T09:00:03Z retry state=${packed}
2026-01-01T09:00:04Z 401 for ${old}
2026-01-01T09:00:05Z client 203.0.113.9 mail=ada@example.test
2026-01-01T09:00:06Z upload ref Zq8vR2nXw7LpT4mKe9bHs3dYcF6gJ1aU5oN0 stored`;
};

const HAR = async () => JSON.stringify({ log: { version: '1.2', creator: { name: 'example', version: '1' }, entries: [
  {
    startedDateTime: '2026-01-01T09:00:00.000Z',
    request: { method: 'POST', url: 'https://api.example.test/login', headers: [{ name: 'Content-Type', value: 'application/json' }], postData: { mimeType: 'application/json', text: JSON.stringify({ user: 'ada', password: 'hunter2-Zebra' }) } },
    response: { status: 200, headers: [{ name: 'Set-Cookie', value: 'session=s3cr3tSessionValue91; HttpOnly' }], content: { mimeType: 'application/json', text: '{"ok":true}' } },
  },
  {
    startedDateTime: '2026-01-01T09:00:01.000Z',
    request: { method: 'GET', url: 'https://api.example.test/v1/orders?limit=10', headers: [{ name: 'Authorization', value: `Bearer ${await token({ sub: 'grace', exp: 1700003600 })}` }] },
    response: { status: 401, headers: [], content: { mimeType: 'application/json', text: '{"error":"expired"}' } },
  },
] } }, null, 2);

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text; // decoded data is only ever set as text
  return n;
};
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s);

const playground: Playground = {
  id: ID,
  title: 'Unwrap Decoder',
  pkg: '@johnhenry/unwrap',
  hue: 202,
  blurb: 'Paste an opaque string: every layer inside is named and opened. Change a buried value and the whole string is rebuilt around it, or mask the secrets in a log or HAR file.',
  docs: 'https://opensource.johnhenry.me/unwrap/',
  mount(host) {
    const defaults = { sample: 'login' };
    const st = readState(defaults);
    if (!(st.sample in SAMPLES)) st.sample = 'login';

    const root = el('div', 'pg-unwrap');
    root.innerHTML = `
      <section class="panel">
        <h3>1 · What is this string?</h3>
        <p class="hint">Paste anything, or pick a sample. It is read in this page: nothing you paste is sent anywhere or put in the link.</p>
        <div class="uw-actions" data-samples role="group" aria-label="Samples"></div>
        <textarea class="code" data-input spellcheck="false" autocomplete="off" aria-label="Text to unwrap"></textarea>
        <div class="uw-actions">
          <button class="btn" data-copy title="Copy a link to this sample">copy link</button>
          <span class="stat" data-stat aria-live="polite"></span>
        </div>
        <details class="uw-schema" data-schema hidden><summary>This example is read with a schema</summary><pre class="code"></pre></details>
      </section>

      <div class="grid-2">
        <section class="panel">
          <h3>2 · Its layers</h3>
          <p class="hint">Each box was found inside the one around it. Pick one to look into it.</p>
          <div data-tree></div>
          <details class="uw-more" data-view><summary>The same, as terminal text or JSON</summary>
            <div class="uw-actions" role="group" aria-label="Format">
              <button class="btn" type="button" data-format="text" aria-pressed="true">renderTree()</button>
              <button class="btn" type="button" data-format="json" aria-pressed="false">toPlain()</button>
            </div>
            <pre class="code uw-raw" data-view-out></pre>
          </details>
        </section>
        <section class="panel" data-detail>
          <h3 data-title></h3>
          <p class="hint" data-summary></p>
          <ul class="uw-warnings" data-warnings hidden></ul>
          <dl class="uw-fields" data-fields></dl>
          <div class="uw-actions" data-alts></div>
          <label class="uw-edit" data-edit><span data-edit-label></span><textarea class="code" data-editor spellcheck="false"></textarea></label>
          <pre class="code uw-raw" data-raw hidden></pre>
          <label class="uw-key" data-key-row hidden>Key to sign with <input data-key placeholder="empty: the token is left unsigned" autocomplete="off" spellcheck="false"></label>
          <div class="uw-verify" data-jwt-row hidden>
            <label>Key to check with: shared secret, public key, certificate, JWK or JWKS
              <textarea class="code" data-check-key rows="1" autocomplete="off" spellcheck="false"></textarea></label>
            <button class="btn" data-check-sig type="button">check signature</button>
            <p class="hint">The samples come with their demo key. <code>verifyJwt()</code> checks the signature only, not the dates.</p>
          </div>
          <div class="uw-verify" data-chain-row hidden>
            <label class="uw-key">Host name <input data-host placeholder="example.test" autocomplete="off" spellcheck="false"></label>
            <button class="btn" data-check-chain type="button">check certificate</button>
          </div>
          <ul class="uw-report" data-verdict aria-live="polite"></ul>
          <details class="uw-more" data-hash-box><summary>Compare with a SHA hash</summary>
            <p class="hint"><code>verifyHash()</code> hashes this layer: its bytes, or its text without the space around it.</p>
            <label class="uw-key">Expected hash <input data-hash placeholder="sha256:…" autocomplete="off" spellcheck="false"></label>
            <button class="btn" data-check-hash type="button">compare</button>
            <p class="stat" data-hash-result aria-live="polite"></p>
          </details>
        </section>
      </div>

      <section class="panel">
        <h3>3 · Wrapped back up</h3>
        <p class="hint">Edit the selected layer above. <code>rewrap()</code> rebuilds every layer around it, down to the compression and the signature.</p>
        <pre class="code uw-out" data-out aria-live="polite"></pre>
        <p class="stat" data-notes></p>
        <div class="uw-actions"><button class="btn primary" data-use disabled>unwrap the result</button></div>
        <p class="hint">Or change one value by its path with <code>setValue()</code>, without picking a layer. It starts from the text in box 1.</p>
        <div class="uw-actions">
          <label class="uw-key">Path <input data-path value="$.role" autocomplete="off" spellcheck="false"></label>
          <label class="uw-key">New value <input data-value value="admin" autocomplete="off" spellcheck="false"></label>
          <button class="btn" data-set type="button">set by path</button>
        </div>
      </section>

      <section class="panel">
        <h3>4 · Before you share a log</h3>
        <p class="hint"><code>redact()</code> masks secrets in every layer: the third line hides the same password in base64. <code>scan()</code> lists what is in there. <b>Neither recognises every secret</b>, so read the result first. <a href="https://opensource.johnhenry.me/unwrap/redact-and-scan/" target="_blank" rel="noopener">what they look for ↗</a></p>
        <div class="uw-actions" role="group" aria-label="Log samples">
          <button class="btn" type="button" data-log-sample="log" aria-pressed="true">log lines</button>
          <button class="btn" type="button" data-log-sample="har" aria-pressed="false">HAR file</button>
        </div>
        <div class="grid-2">
          <div>
            <textarea class="code" data-log spellcheck="false" autocomplete="off" aria-label="Log to check"></textarea>
            <label class="uw-check"><input type="checkbox" data-personal> also mask email, IPv4 and card numbers</label>
            <label class="uw-check"><input type="checkbox" data-strict> strict: also mask long values that cannot be identified</label>
          </div>
          <div>
            <pre class="code uw-safe" data-safe aria-live="polite"></pre>
            <ul class="uw-report" data-report></ul>
          </div>
        </div>
      </section>

      <section class="panel">
        <h3>5 · What differs?</h3>
        <p class="hint"><code>compareTrees()</code> compares two values layer by layer. It starts with a viewer token and an admin token.</p>
        <div class="grid-2">
          <textarea class="code" data-a spellcheck="false" autocomplete="off" aria-label="First value"></textarea>
          <textarea class="code" data-b spellcheck="false" autocomplete="off" aria-label="Second value"></textarea>
        </div>
        <pre class="code uw-raw" data-diff aria-live="polite"></pre>
      </section>

      <section class="panel">
        <h3>6 · Your own formats and .proto</h3>
        <p class="hint"><code>setFormats()</code> takes a JSON list of patterns, and <code>setSchemas()</code> takes .proto text. Both change how everything on this page is read. What you enter stays in this page.</p>
        <div class="grid-2">
          <textarea class="code" data-formats spellcheck="false" autocomplete="off" aria-label="Formats as JSON" placeholder='[{ "name": "...", "pattern": "..." }]'></textarea>
          <textarea class="code" data-proto spellcheck="false" autocomplete="off" aria-label=".proto text" placeholder="message Order { string id = 1; }"></textarea>
        </div>
        <div class="uw-actions">
          <button class="btn primary" type="button" data-apply>use them</button>
          <button class="btn" type="button" data-example>fill in a format example</button>
          <span class="stat" data-ext-stat aria-live="polite"></span>
        </div>
      </section>`;
    host.appendChild(root);

    const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector(s) as T;
    const input = $<HTMLTextAreaElement>('[data-input]'), editor = $<HTMLTextAreaElement>('[data-editor]');
    const log = $<HTMLTextAreaElement>('[data-log]'), personal = $<HTMLInputElement>('[data-personal]'), keyBox = $<HTMLInputElement>('[data-key]');
    const strict = $<HTMLInputElement>('[data-strict]'), checkKey = $<HTMLTextAreaElement>('[data-check-key]');
    const formats = $<HTMLTextAreaElement>('[data-formats]'), proto = $<HTMLTextAreaElement>('[data-proto]');
    const left = $<HTMLTextAreaElement>('[data-a]'), right = $<HTMLTextAreaElement>('[data-b]');
    const out = $('[data-out]'), notes = $('[data-notes]'), use = $<HTMLButtonElement>('[data-use]'), treeBox = $('[data-tree]');

    let gone = false;
    let tree: Layer | null = null, picked: Layer | null = null, result = '';
    // setSchemas() is for the whole program: a sample's own schema wins, else the one entered in panel 6.
    let sampleSchema = '', userSchema = '', format = 'text', logSample = 'log';
    // Work is async and typing is fast: only the newest run of each kind may draw.
    const run = { read: 0, wrap: 0, log: 0, check: 0, diff: 0 };
    const timers: Record<string, number | undefined> = {};
    const later = (name: string, fn: () => void) => { clearTimeout(timers[name]); timers[name] = window.setTimeout(fn, DEBOUNCE); };

    /* ---------- layers ---------- */
    const count = (n: Layer): number => 1 + n.children.reduce((s, c) => s + count(c), 0);
    const deepest = (n: Layer): number => 1 + Math.max(0, ...n.children.map(deepest));
    /** Where to start: the innermost layer that can be edited as JSON, else the end of the wrapping (each layer holding just one). */
    function start(n: Layer): Layer {
      let best = n, depth = -1;
      while (best.children.length === 1) best = best.children[0];
      (function walk(x: Layer, d: number) {
        const e = editable(x);
        if (e?.format === 'json' && d > depth) { best = x; depth = d; }
        x.children.forEach((c) => walk(c, d + 1));
      })(n, 0);
      return best;
    }
    function box(n: Layer): HTMLElement {
      const wrap = el('div', 'uw-layer'), b = el('button', 'uw-name');
      b.type = 'button';
      b.dataset.kind = n.kind;
      b.setAttribute('aria-pressed', String(n === picked));
      if (n.via) b.append(el('span', 'uw-via', n.via));
      b.append(el('b', '', n.label), el('span', 'uw-sum', cut(n.summary, 90)));
      if (n.warnings.length) b.append(el('span', 'uw-flag', `${n.warnings.length} warning${n.warnings.length === 1 ? '' : 's'}`));
      b.addEventListener('click', () => {
        picked = n;
        treeBox.querySelectorAll('.uw-name').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        detail();
      });
      wrap.append(b, ...n.children.map(box));
      return wrap;
    }

    function detail() {
      const n = picked;
      run.wrap++;
      $('[data-detail]').hidden = !n;
      clearChecks();
      result = ''; out.textContent = ''; notes.textContent = ''; use.disabled = true;
      if (!n) return;
      $('[data-title]').textContent = n.label;
      $('[data-summary]').textContent = n.summary;
      const w = $('[data-warnings]');
      w.hidden = !n.warnings.length;
      w.replaceChildren(...n.warnings.map((x) => el('li', '', x)));
      $('[data-fields]').replaceChildren(...n.fields.flatMap((f) => [el('dt', '', f.k), el('dd', f.tone ?? '', cut(f.v, 240))]));
      $('[data-alts]').replaceChildren(...(n === tree && n.alts?.length
        ? [el('span', 'stat', 'Not right? Read it as'), ...n.alts.slice(0, 5).map((a) => {
          const b = el('button', 'btn', a.label);
          b.dataset.as = a.kind;
          b.addEventListener('click', () => void read(a.kind));
          return b;
        })] : []));
      const e = editable(n), raw = $('[data-raw]');
      $('[data-edit]').hidden = !e;
      $('[data-edit-label]').textContent = e?.format === 'json' ? 'Edit it as JSON' : 'Edit it';
      editor.value = e?.text ?? '';
      $('[data-key-row]').hidden = !e?.signed;
      $('[data-jwt-row]').hidden = n.kind !== 'jwt';
      $('[data-chain-row]').hidden = !pemOf(n);
      raw.hidden = !!e;
      // A compressed layer has no text of its own, so show what came out of it.
      const inside = n.children.length === 1 && typeof n.children[0].input === 'string' ? n.children[0].input : '';
      raw.textContent = e ? '' : n.jsonText ?? (n.json !== undefined ? JSON.stringify(n.json, null, 2) : n.text ?? n.hex ?? inside);
      if (!e) notes.textContent = 'This layer, or one around it, can be read but not edited.';
      else void wrapUp();
    }

    async function wrapUp() {
      const n = picked, id = ++run.wrap;
      if (!n || !editable(n)) return;
      try {
        const key = keyBox.value;
        const r = await rewrap(n, editor.value, key ? { sign: signer(key) } : {});
        const value = typeof r.value === 'string' ? r.value : text64(r.value);
        // Check the rebuilt string the way a receiver would: open it again and verify what was signed.
        const again = await analyze(value);
        let check = '';
        const find = (x: Layer): Layer | undefined => (x.kind === 'jwt' ? x : x.children.map(find).find(Boolean));
        const jwt = again && find(again);
        if (key && jwt?.input) check = (await verifyJwt(jwt.input, key).catch((e: Error) => ({ detail: e.message }))).detail;
        if (gone || id !== run.wrap) return;
        const same = value.trim() === input.value.trim(); // rewrap() keeps surrounding space
        result = value;
        out.textContent = value;
        out.classList.remove('error');
        use.disabled = same;
        notes.textContent = [same ? 'Unchanged, so it is the same string.' : 'Rebuilt around your change.', ...r.notes, check].filter(Boolean).join(' ');
      } catch (e) {
        if (gone || id !== run.wrap) return;
        result = ''; use.disabled = true;
        out.classList.add('error');
        out.textContent = (e as Error).message;
        notes.textContent = '';
      }
    }

    /* ---------- checks ---------- */
    const pemOf = (n: Layer): string => {
      if (n.kind !== 'cert' && n.kind !== 'pem') return '';
      for (let x: Layer | undefined = n; x; x = x.parent) if (x.input?.includes('-----BEGIN CERTIFICATE-----')) return x.input;
      return '';
    };
    const line = (cls: string, a: string, b: string) => { const li = el('li', cls); li.append(el('b', '', a), ` ${b}`); return li; };
    function clearChecks() {
      run.check++;
      $('[data-verdict]').replaceChildren();
      $('[data-hash-result]').textContent = '';
    }
    async function check<T>(work: () => Promise<T>, show: (r: T) => void, fail: (message: string) => void) {
      clearChecks();
      const id = run.check;
      try {
        const r = await work();
        if (!gone && id === run.check) show(r);
      } catch (e) {
        if (!gone && id === run.check) fail((e as Error).message);
      }
    }
    const verdict = (...items: HTMLElement[]) => $('[data-verdict]').replaceChildren(...items);
    const mark = (ok: boolean | null) => (ok === null ? 'note' : ok ? 'pass' : 'fail');
    $('[data-check-sig]').addEventListener('click', () => {
      const n = picked;
      if (n?.input) void check(() => verifyJwt(n.input!, checkKey.value), (r) => verdict(line('', mark(r.ok), r.detail)), (m) => verdict(line('', 'error', m)));
    });
    $('[data-check-chain]').addEventListener('click', () => {
      const pem = picked && pemOf(picked);
      const hostName = $<HTMLInputElement>('[data-host]').value.trim();
      if (pem) void check(() => verifyChain(pem, hostName ? { host: hostName } : {}), (r) => verdict(...r.steps.map((s) => line('', mark(s.ok), s.detail))), (m) => verdict(line('', 'error', m)));
    });
    $('[data-check-hash]').addEventListener('click', () => {
      const n = picked, expected = $<HTMLInputElement>('[data-hash]').value;
      const data = n?.bytes ?? n?.input ?? n?.text;
      const say = (t: string) => { $('[data-hash-result]').textContent = t; };
      if (data === undefined) { clearChecks(); say('This layer has no bytes or text of its own to hash.'); return; }
      void check(() => verifyHash(data, expected), (r) => say(r.detail), say);
    });

    /* ---------- the tree as text ---------- */
    function view() {
      if (!$<HTMLDetailsElement>('[data-view]').open) return;
      $('[data-view-out]').textContent = !tree ? '' : format === 'json' ? JSON.stringify(toPlain(tree), null, 2) : renderTree(tree, { width: 80 });
    }
    $('[data-view]').addEventListener('toggle', view);
    root.querySelectorAll<HTMLElement>('[data-format]').forEach((b) => b.addEventListener('click', () => {
      format = b.dataset.format!;
      root.querySelectorAll<HTMLElement>('[data-format]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      view();
    }));

    /* ---------- set by path ---------- */
    $('[data-set]').addEventListener('click', async () => {
      const id = ++run.wrap, from = tree, path = $<HTMLInputElement>('[data-path]').value.trim();
      const key = keyBox.value;
      result = ''; use.disabled = true; out.textContent = ''; notes.textContent = '';
      out.classList.remove('error');
      try {
        if (!from) throw new Error('There is nothing in box 1.');
        if (!path) throw new Error('Enter a path, such as $.role or ?state.');
        const r = await setValue(from, path, $<HTMLInputElement>('[data-value]').value, key ? { sign: signer(key) } : {});
        if (gone || id !== run.wrap) return;
        result = typeof r.value === 'string' ? r.value : text64(r.value);
        out.textContent = result;
        use.disabled = result.trim() === input.value.trim();
        notes.textContent = [`Changed ${path} in the ${r.layer} layer.`, ...r.notes].join(' ');
      } catch (e) {
        if (gone || id !== run.wrap) return;
        out.classList.add('error');
        out.textContent = (e as Error).message;
      }
    });

    /* ---------- compare ---------- */
    async function compare() {
      const id = ++run.diff, box = $('[data-diff]');
      try {
        const [a, b] = await Promise.all([analyze(left.value), analyze(right.value)]);
        if (gone || id !== run.diff) return;
        box.textContent = a && b ? renderDiff(compareTrees(a, b)) : 'Enter a value in both boxes.';
      } catch (e) {
        if (!gone && id === run.diff) box.textContent = (e as Error).message;
      }
    }

    /* ---------- your own formats and schemas ---------- */
    function useSchema(text: string) {
      sampleSchema = text;
      setSchemas(sampleSchema || userSchema);
      $('[data-schema]').hidden = !sampleSchema;
      $('[data-schema] pre').textContent = sampleSchema;
    }
    function apply() {
      const said: string[] = [];
      try {
        const list = formats.value.trim() ? JSON.parse(formats.value) : [];
        setFormats(list);
        said.push(`${list.length} format${list.length === 1 ? '' : 's'}`);
        const names = setSchemas(proto.value);
        userSchema = proto.value;
        said.push(names.length ? `messages: ${names.join(', ')}` : 'no .proto');
        useSchema('');
        $('[data-ext-stat]').textContent = `In use: ${said.join('; ')}.`;
      } catch (e) {
        $('[data-ext-stat]').textContent = (e as Error).message;
        return;
      }
      run.read++; // a sample still being packed must not undo this
      void read();
      void checkLog();
      void compare();
    }
    $('[data-apply]').addEventListener('click', apply);
    $('[data-example]').addEventListener('click', () => {
      formats.value = JSON.stringify([{ name: 'Order ID', pattern: '^ord_(?<region>[a-z]{2})_(?<created>\\d{10})$', description: 'An order in our shop' }], null, 2);
      typed('ord_eu_1700000000');
      apply();
    });

    async function read(as?: string) {
      const id = ++run.read, t0 = performance.now();
      const next = await analyze(input.value, as ? { as } : {});
      if (gone || id !== run.read) return;
      tree = next;
      picked = tree && start(tree);
      treeBox.replaceChildren(tree ? box(tree) : el('p', 'hint', 'Nothing to open yet.'));
      const stat = $('[data-stat]');
      stat.textContent = tree ? `${tree.label}: ${count(tree)} layer${count(tree) === 1 ? '' : 's'}, ${deepest(tree)} deep, in ${Math.max(1, Math.round(performance.now() - t0))} ms` : '';
      detail();
      view();
    }

    /** Text that is not a sample gets neither the sample's demo key nor its schema. */
    function typed(text?: string) {
      run.read++; // a sample still being packed must not replace what is typed
      if (text !== undefined) input.value = text;
      if (keyBox.value === KEY) keyBox.value = '';
      if (checkKey.value === KEY) checkKey.value = '';
      useSchema('');
      markSample('');
      writeState({ sample: defaults.sample }, defaults);
    }

    /* ---------- samples ---------- */
    const markSample = (id: string) => root.querySelectorAll<HTMLElement>('[data-sample]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sample === id)));
    async function load(id: string) {
      const mine = ++run.read;
      const text = await SAMPLES[id].make();
      if (gone || mine !== run.read) return;
      // A schema is kept for the whole program, so each sample sets its own or clears the last one's.
      useSchema(SAMPLES[id].schema ?? '');
      keyBox.value = checkKey.value = KEY;
      input.value = text;
      markSample(id);
      writeState({ sample: id }, defaults);
      await read();
    }
    $('[data-samples]').append(...Object.entries(SAMPLES).map(([id, s]) => {
      const b = el('button', 'btn', s.label);
      b.dataset.sample = id;
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => void load(id));
      return b;
    }));

    /* ---------- the log ---------- */
    async function checkLog() {
      const id = ++run.log, options = { personal: personal.checked }, masking = { ...options, strict: strict.checked };
      const safe = $('[data-safe]'), report = $('[data-report]');
      try {
        const [r, s] = await Promise.all([redact(log.value, masking), scan(log.value, options)]);
        if (gone || id !== run.log) return;
        safe.textContent = r.value;
        // The requests are listed from the masked text, so that no secret in a path shows.
        const requests = s.kind === 'har' ? harRequests(r.value) ?? [] : [];
        report.replaceChildren(
          el('li', 'title', scanTitle(s)),
          ...requests.map((q) => line('', `request ${q.n}`, `${q.method} ${cut(q.where, 80)} → ${q.status}`)),
          ...s.attention.map((a) => line(a.level, a.what, [a.detail, places(a.at, s.unit)].filter(Boolean).join(' · '))),
          ...s.ids.map((g) => line('', g.kind, `${g.distinct} different`)),
          ...r.unchecked.map((u) => line('problem', 'Not identified', `${u.start}…: ${u.why}, left as is`)),
          ...(s.attention.length || s.ids.length || r.unchecked.length ? [] : [el('li', '', 'Nothing was recognised. That does not mean nothing is there.')]),
        );
      } catch (e) {
        if (gone || id !== run.log) return;
        safe.textContent = (e as Error).message;
        report.replaceChildren();
      }
    }

    input.addEventListener('input', () => {
      typed();
      later('read', () => void read());
    });
    editor.addEventListener('input', () => later('wrap', () => void wrapUp()));
    keyBox.addEventListener('input', () => later('wrap', () => void wrapUp()));
    log.addEventListener('input', () => later('log', () => void checkLog()));
    personal.addEventListener('change', () => void checkLog());
    strict.addEventListener('change', () => void checkLog());
    root.querySelectorAll<HTMLElement>('[data-log-sample]').forEach((b) => b.addEventListener('click', async () => {
      logSample = b.dataset.logSample!;
      root.querySelectorAll<HTMLElement>('[data-log-sample]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      const t = logSample === 'har' ? await HAR() : await LOG();
      if (gone || logSample !== b.dataset.logSample) return;
      log.value = t;
      void checkLog();
    }));
    left.addEventListener('input', () => later('diff', () => void compare()));
    right.addEventListener('input', () => later('diff', () => void compare()));
    use.addEventListener('click', () => {
      if (!result) return;
      input.value = result;
      markSample('');
      writeState({ sample: defaults.sample }, defaults);
      void read();
    });
    $('[data-copy]').addEventListener('click', async (e) => {
      const b = e.currentTarget as HTMLButtonElement;
      await copyLink();
      b.textContent = 'copied';
      timers.copy = window.setTimeout(() => { b.textContent = 'copy link'; }, 1200);
    });

    void load(st.sample);
    void LOG().then((t) => { if (!gone && !log.value) { log.value = t; void checkLog(); } });
    void Promise.all([session(), token({ iss: 'https://auth.example.test', sub: 'user_4821', role: 'admin', scope: 'read:orders write:orders', iat: now() - 600, exp: now() + 3000 })]).then(([a, b]) => {
      if (gone || left.value || right.value) return;
      left.value = a;
      right.value = b;
      void compare();
    });

    return () => {
      gone = true;
      setSchemas('');
      setFormats([]);
      Object.values(timers).forEach((t) => clearTimeout(t));
    };
  },
};

export default playground;
