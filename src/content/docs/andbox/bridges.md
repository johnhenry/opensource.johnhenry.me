---
title: "Bridges"
description: "The bridges option: give sandboxed code a global that proxies a host API, with handles, streams, abort, callbacks and consent, without sharing a host object."
sidebar:
  order: 4
---

A capability is one function. Some host APIs are more than that: a session you create, use several times and destroy; a
stream of chunks; a call you want to cancel; a progress callback. `bridges` (0.3.0,
[andbox#46](https://github.com/johnhenry/andbox/issues/46)) shares such an API with sandboxed code **without sharing a
host object**. Each entry becomes a global in the sandbox whose methods send structured-clone messages to functions you
define on the host. It is the same pattern as [`network`](/andbox/network/): a sandbox-side shim backed by a gated host
side.

```js
import { createSandbox, defineBridge } from '@johnhenry/andbox';

// Stand-ins for your own host API
class Notebook {
  constructor(name) { this.name = name; this.items = []; }
  get size() { return this.items.length; }
  add(text) { this.items.push(text); return this.items.length; }
  *entries() { yield* this.items; }
  close() {}
}
const db = { search: async (query) => [query] };

const notes = defineBridge({            // defineBridge() only validates; a plain object works too
  api: {
    // Every method gets a context first: ctx.signal, ctx.state, ctx.handle(), ctx.target.
    open: { handle: true, call: (ctx, name) => ctx.handle('Notebook', new Notebook(name)) },
    search: (ctx, query) => db.search(query, { signal: ctx.signal }),
  },
  handles: {
    Notebook: {                                   // host objects the sandbox holds handles to
      methods: {
        add: (ctx, text) => ctx.target.add(text), // ctx.target is the host object
        read: { stream: true, call: (ctx) => ctx.target.entries() }, // ReadableStream or (async) iterable
      },
      props: ['name', 'size'],                    // copied to the sandbox, refreshed after every call
      destroy: (notebook) => notebook.close(),    // on handle.destroy() and when the sandbox goes away
    },
  },
  limits: { maxHandles: 4, maxStreams: 2, maxResultBytes: 1_000_000, timeoutMs: 30_000 },
  onRequest: async ({ method, args }) => true,    // ask your user here; only `true` allows
});

const sandbox = await createSandbox({
  bridges: { notes },
  policy: { capabilities: { 'notes.Notebook.add': { maxCalls: 100 } } }, // the gate applies per method
});

await sandbox.evaluate(`
  const book = await notes.open('ideas');          // a handle: methods, props, destroy()
  await book.add('hello');
  for await (const entry of book.read()) console.log(entry); // pulled chunk by chunk
  const c = new AbortController();
  setTimeout(() => c.abort(), 100);
  await notes.search('x', { signal: c.signal });   // aborting rejects here and aborts ctx.signal on the host
  book.destroy();
`);
await sandbox.dispose();
```

## Inside the sandbox

The global (`notes`, also on `globalThis`, so imported libraries see it) has the `api` tree as nested namespaces of
async methods. Arguments and results cross by structured clone (`Map`, `Date`, typed arrays and `Blob` survive; a result
that cannot be cloned rejects with `DataCloneError`). Host errors reject with their `name` and `message`: a
`DOMException` name such as `NotAllowedError` becomes a `DOMException`, `TypeError` and `RangeError` keep their types,
and the host stack never crosses.

- **Handles.** A method that returns `ctx.handle(type, object)` gives the sandbox an object with the type's methods, its
  `props` as read-only getters, `destroy()` and `[Symbol.dispose]`. The host object stays on the host under a random id.
  A handle can be passed back as an argument (the host method receives the host object). After `destroy()`, calls reject
  with `InvalidStateError` and pending ones with `AbortError`. Mark a method `handle: true` so `limits.maxHandles` is
  checked before it runs.
- **Streams.** A `stream: true` method returns a `ReadableStream` at once. It is pull-driven: the host reads only when
  the sandbox asks for the next chunk. `cancel()`, a `break` out of `for await`, an aborted signal or
  `limits.timeoutMs` cancel the host stream and abort `ctx.signal`.
- **Abort.** An `AbortSignal` anywhere in the arguments rejects the call in the sandbox at once and aborts `ctx.signal`
  on the host. `ctx.signal` also aborts on timeout, on `destroy()` of the handle, and when the Worker or frame is
  terminated.
- **Callbacks.** A function in the arguments becomes an async proxy on the host: calling it runs the function **in the
  sandbox** and resolves with its cloned result. It lives as long as the call, or, when the call returned a handle, as
  long as that handle.

## On the host

Every method call is a call through the [capability gate](/andbox/api/#gatecapabilitiescapabilities-policy) named
`${bridge}.${method}` (`notes.open`, `notes.Notebook.add`), so `policy` limits it and `stats().gate.perCapability`
counts it; `host.call()` cannot reach those names. Then `onRequest` is asked (if given), then the method runs.
`stats().bridges.notes` shows live `handles`, `streams` and `pendingCalls`, plus whatever the definition's
`stats(state)` returns.

| Definition field | Type | Description |
|---|---|---|
| `api` | tree of methods | Namespaces and methods of the global. A method is `(ctx, ...args) => value` or `{ call, stream?, handle?, requiresUserActivation? }`. |
| `handles` | `{ [type]: { methods?, props?, destroy? } }` | Host object types. `methods` get `ctx.target`; `props` are copied (primitives and arrays of primitives); `destroy(target)` releases it. |
| `limits` | `{ maxHandles, maxStreams, maxResultBytes, timeoutMs }` | Per sandbox; defaults 32, 8, 0, 0 (0 = unlimited). `maxResultBytes` is approximate and applies to each result and stream chunk; `timeoutMs` covers one call, and a stream until it ends. |
| `onRequest` | `(request) => boolean \| Promise<boolean>` | Consent hook: `{ bridge, method, args, handle, requiresUserActivation, userActivation, signal }`. Only `true` allows; anything else or a throw rejects in the sandbox with `NotAllowedError`. It may wait for the user. Asked for every method call, not for `destroy()`, cancel or abort. |
| `createState`, `stats` | functions | Per-sandbox state (`ctx.state`, kept across restarts) and extra `stats()` fields. |
| `client`, `clientOptions` | function, JSON | A self-contained function run **in the sandbox** with the generated global, to adapt shapes a message cannot carry. |
| `globals` | `{ alias: 'path' }` | Extra sandbox globals pointing into the api, e.g. `{ LanguageModel: 'languageModel' }`. |

## User activation

Some host APIs need a gesture on the page. andbox cannot grant activation, and the sandbox cannot produce it. Mark the
method `requiresUserActivation: true | 'transient' | 'sticky'`, or a function `(ctx, ...args)` that decides per call.
`onRequest` then sees `requiresUserActivation` and the page's current `userActivation`, and after it allows, andbox
checks `navigator.userActivation` and refuses with `NotAllowedError` if the page has none. To satisfy it, show a button
and resolve `onRequest` **from its click handler**. Where the platform has no `navigator.userActivation` (Node), the
check is skipped.

## Lifetime

Handles, streams and callbacks belong to the Worker or frame that made them. When it is terminated (`dispose()`, a
timeout or abort of `evaluate()`, a crash, an iframe navigation) every handle's `destroy` runs on the host, every stream
is cancelled, every in-flight call's `ctx.signal` aborts, and pending callbacks reject. The next `evaluate()` runs in a
fresh runtime. Keep `defaultTimeoutMs` above your slowest bridge call: a timed-out `evaluate()` destroys the sandbox's
handles with the runtime.

## Modes and limits

- `worker`, `node-worker` (the host API has to exist in Node) and `iframe`. `wasm`, `inline`, `data-uri` and
  `service-worker` throw if `bridges` is given. In `wasm`, expose capabilities and use `host.call()`.
- A bridge name or alias must be an identifier that is not a runtime name (`host`, `sandboxImport`, `console`, `fetch`,
  `self`, ...). Method names may not be `then`, `constructor`, `destroy` and the like. A capability with a bridge
  method's gate name throws.
- Not supported: events on handles, `props` that change without a call (they are snapshots), passing a stream or a
  function in a result, and an argument object with its own `__andbox_bridge__` key (it is read as a reference).

Example `10-bridges-share-a-host-api.mjs` in the repo's [`examples/`](https://github.com/johnhenry/andbox/tree/main/examples)
runs a notes bridge under Node.
