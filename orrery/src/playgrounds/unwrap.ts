import type { Playground } from '../registry';
import { analyze, editable, redact, rewrap, scan, places, setSchemas, signer, verifyJwt, type Layer } from '@johnhenry/unwrap';
import { readState, writeState, copyLink } from '../state';
import './unwrap.css';

/**
 * Unwrap Decoder: @johnhenry/unwrap, live.
 *
 * `analyze()` names the text and opens every layer inside it, `rewrap()` puts an edited layer back and rebuilds the rest,
 * and `redact()` / `scan()` run on a log. Nothing here decodes anything itself.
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
2026-01-01T09:00:05Z client 203.0.113.9 mail=ada@example.test`;
};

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
  blurb: 'Paste an opaque string: every layer inside is named and opened. Change a buried value and the whole string is rebuilt around it.',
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
        </section>
        <section class="panel" data-detail>
          <h3 data-title></h3>
          <p class="hint" data-summary></p>
          <ul class="uw-warnings" data-warnings hidden></ul>
          <dl class="uw-fields" data-fields></dl>
          <div class="uw-actions" data-alts></div>
          <label class="uw-edit" data-edit><span data-edit-label></span><textarea class="code" data-editor spellcheck="false"></textarea></label>
          <pre class="code uw-raw" data-raw hidden></pre>
          <label class="uw-key" data-key-row hidden>Key to sign with <input data-key value="${KEY}" autocomplete="off" spellcheck="false"></label>
        </section>
      </div>

      <section class="panel">
        <h3>3 · Wrapped back up</h3>
        <p class="hint">Edit the selected layer above. <code>rewrap()</code> rebuilds every layer around it, down to the compression and the signature.</p>
        <pre class="code uw-out" data-out aria-live="polite"></pre>
        <p class="stat" data-notes></p>
        <div class="uw-actions"><button class="btn primary" data-use disabled>unwrap the result</button></div>
      </section>

      <section class="panel">
        <h3>4 · Before you share a log</h3>
        <p class="hint"><code>redact()</code> masks secrets in every layer: the third line hides the same password in base64. <code>scan()</code> lists what is in there. <b>Neither recognises every secret</b>, so read the result first. <a href="https://opensource.johnhenry.me/unwrap/redact-and-scan/" target="_blank" rel="noopener">what they look for ↗</a></p>
        <div class="grid-2">
          <div>
            <textarea class="code" data-log spellcheck="false" autocomplete="off" aria-label="Log to check"></textarea>
            <label class="uw-check"><input type="checkbox" data-personal> also mask email, IPv4 and card numbers</label>
          </div>
          <div>
            <pre class="code uw-safe" data-safe aria-live="polite"></pre>
            <ul class="uw-report" data-report></ul>
          </div>
        </div>
      </section>`;
    host.appendChild(root);

    const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector(s) as T;
    const input = $<HTMLTextAreaElement>('[data-input]'), editor = $<HTMLTextAreaElement>('[data-editor]');
    const log = $<HTMLTextAreaElement>('[data-log]'), personal = $<HTMLInputElement>('[data-personal]'), keyBox = $<HTMLInputElement>('[data-key]');
    const out = $('[data-out]'), notes = $('[data-notes]'), use = $<HTMLButtonElement>('[data-use]'), treeBox = $('[data-tree]');

    let gone = false;
    let tree: Layer | null = null, picked: Layer | null = null, result = '';
    // Work is async and typing is fast: only the newest run of each kind may draw.
    const run = { read: 0, wrap: 0, log: 0 };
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
        const same = value === input.value.trim();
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
    }

    /* ---------- samples ---------- */
    const markSample = (id: string) => root.querySelectorAll<HTMLElement>('[data-sample]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sample === id)));
    async function load(id: string) {
      const mine = ++run.read;
      const text = await SAMPLES[id].make();
      if (gone || mine !== run.read) return;
      // A schema is kept for the whole program, so each sample sets its own or clears the last one's.
      const schema = SAMPLES[id].schema ?? '';
      setSchemas(schema);
      $('[data-schema]').hidden = !schema;
      $('[data-schema] pre').textContent = schema;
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
      const id = ++run.log, options = { personal: personal.checked };
      const safe = $('[data-safe]'), report = $('[data-report]');
      try {
        const [r, s] = await Promise.all([redact(log.value, options), scan(log.value, options)]);
        if (gone || id !== run.log) return;
        safe.textContent = r.value;
        const line = (cls: string, a: string, b: string) => { const li = el('li', cls); li.append(el('b', '', a), ` ${b}`); return li; };
        report.replaceChildren(
          ...s.attention.map((a) => line(a.level, a.what, [a.detail, places(a.at, s.unit)].filter(Boolean).join(' · '))),
          ...s.ids.map((g) => line('', g.kind, `${g.distinct} different`)),
          ...(r.unchecked.length ? [line('problem', 'Not identified', `${r.unchecked.length}, left as is`)] : []),
          ...(s.attention.length || s.ids.length || r.unchecked.length ? [] : [el('li', '', 'Nothing was recognised. That does not mean nothing is there.')]),
        );
      } catch (e) {
        if (gone || id !== run.log) return;
        safe.textContent = (e as Error).message;
        report.replaceChildren();
      }
    }

    input.addEventListener('input', () => {
      run.read++; // a sample still being packed must not replace what is typed
      markSample('');
      writeState({ sample: defaults.sample }, defaults);
      later('read', () => void read());
    });
    editor.addEventListener('input', () => later('wrap', () => void wrapUp()));
    keyBox.addEventListener('input', () => later('wrap', () => void wrapUp()));
    log.addEventListener('input', () => later('log', () => void checkLog()));
    personal.addEventListener('change', () => void checkLog());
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

    return () => {
      gone = true;
      setSchemas('');
      Object.values(timers).forEach((t) => clearTimeout(t));
    };
  },
};

export default playground;
