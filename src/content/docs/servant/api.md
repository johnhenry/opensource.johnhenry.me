---
title: "API"
description: "addEventListener/removeEventListener and the real EventTarget events they carry, start()/stop(), use()/route(), emit(), createServerSentEvent(), and WebSockets."
sidebar:
  order: 1
---

## `addEventListener` / `removeEventListener`

Imported as a side effect from `@johnhenry/servant/event` — importing that
module attaches `addEventListener`/`removeEventListener` onto
`globalThis`. These are the **real, standard `EventTarget` methods** (see
the [WinterTC Minimum Common Web
API](https://min-common-api.proposal.wintertc.org/), which requires
`EventTarget`/`Event`/`CustomEvent`/`ErrorEvent` as globals every
conformant server-side runtime exposes) — not wrappers around an internal
`EventEmitter`. Every listener receives a real `Event` (or a real,
standard subclass), not a plain object:

| Event | Handler receives |
|-------|-------------------|
| `fetch` | A `FetchEvent` — `.request` (the `Request`), `.respondWith(response)` |
| `start` | An `Event` with `.index`, `.port`, `.hostname` (the bound address) |
| `stop` | An `Event` with `.index` |
| `error` | A real `ErrorEvent` — `.message`, `.error` (the original thrown value) |
| `websocket` | An `Event` with `.socket` (the `ws` library socket) and `.request` (the handshake converted to a real `Request`) |

`emit(name, detail)` dispatches a real `CustomEvent`; listeners read the
payload via `event.detail`.

The same two functions are also named exports of `@johnhenry/servant`, if
you'd rather not use the globals.

## Dispatch order

For each HTTP request:

1. `use()` middleware runs in registration order. The first one that returns
   a `Response` ends the request. Any other return value is ignored.
2. `route()` entries are tried in registration order. The first one whose
   method and path both match wins.
3. If no route matches, the request is dispatched as a `fetch` event. Async
   listeners and `respondWith(Promise<Response>)` are awaited. If several
   listeners call `respondWith()`, the last call wins.
4. If nothing produced a response, the client gets `404 Not Found`.

The method is compared exactly, so `route("get", …)` never matches a `GET`
request, and a `GET` route does not answer `HEAD`. Route params are not
URL-decoded: `/hello/a%20b` gives `a%20b`.

`event.request.raw` (and `ctx.raw`) is the underlying Node
`IncomingMessage`.

WebSocket upgrades do not go through this chain. See
[WebSockets](#websockets).

## Errors

An error thrown by a middleware, route handler or `fetch` listener is
dispatched as an `error` event. If it has a numeric `.status` from 400 to
599, the response has that status and `error.message` as its body.
Otherwise it is a `500` with the body `Internal Server Error`. A handler or
listener that produces something other than a usable `Response` also gives a
`500` and an `error` event.

```javascript
route("POST", "/upload", () => {
  throw Object.assign(new Error("Payload too large"), { status: 413 });
});
```

## Global state

Middleware, routes and event listeners belong to the module, not to a
server. Every server you `start()` in the process shares them. Listeners can
be removed with `removeEventListener`; `use()` and `route()` registrations
cannot be removed.

## `start(options)`

Starts an HTTP (or, with `options.https`, HTTPS) server. It returns a
Promise that resolves to `{ index, port, hostname, url }`, and rejects when the
server cannot listen, for example because the port is taken.

```typescript
type ServerOptions = {
  port: number;
  /** Default: "localhost" (loopback only). "0.0.0.0" or "::" binds every interface. */
  hostname?: string;
  /** Passed as-is to Node's https.createServer(). */
  https?: import("node:https").ServerOptions; // usually { key, cert }
};

type Started = {
  index: number;    // this server's index in `servers`
  port: number;     // the bound port; useful with `port: 0`
  hostname: string; // the bound address, not an echo of the option
  url: string;      // "http(s)://<hostname>:<port>/"
};
```

```javascript
const server = await start({ port: 0, hostname: "127.0.0.1" });
console.log(server.url); // http://127.0.0.1:<port>/
await stop(server);
```

The default `"localhost"` can resolve to the IPv6 address `::1`. `url` is then
`http://[::1]:<port>/`.

## `stop(server)`

Stops a server. The argument is the object `start()` resolved to; its bare
`index` is also accepted. Open WebSockets are closed with code `1001`, and
disconnected after one second if they have not closed by then.

## `servers`

A named export: the live array of Node `http.Server` / `https.Server`
instances, indexed by `index`. `stop()` deletes its server's entry, so the
array can have holes.

## `use(middleware)`

Registers a middleware, run in registration order before routing/dispatch
for every HTTP request. It does not run for WebSocket upgrades.
Both `use` and `route` (below) take the same `(request, ctx)` shape — `ctx`
is `{ params, state, remoteAddress, raw }` (`state` is a fresh `Map` per
request, for passing data between middlewares/handlers; `params` is `{}`
until a route actually matches):

```javascript
use(async (req, ctx) => {
  console.log(`[Middleware] ${req.method} ${req.url} from ${ctx.remoteAddress}`);
  return req;
});
```

## `route(method, path, handler)`

Registers a route. `path` is compiled with
[`URLPattern`](https://developer.mozilla.org/en-US/docs/Web/API/URLPattern)
(the native global on this package's Node 26+ floor) — segments prefixed
with `:` are captured into `ctx.params`:

```javascript
route("GET", "/hello/:name", async (req, ctx) => {
  return new Response(`Hello, ${ctx.params.name}!`, { status: 200 });
});
```

## `emit(name, detail)`

Dispatches a real `CustomEvent(name, { detail })` on the same
`EventTarget` `addEventListener` listens on. `detail` is the single payload.

## `createServerSentEvent(data, event?, id?)`

Formats a single `text/event-stream` frame and returns it as a string.
`data` is JSON-encoded. A `Response` body stream takes bytes, so encode the
frame before you enqueue it:

```javascript
addEventListener("fetch", (event) => {
  if (!event.request.url.endsWith("/sse")) return;
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode(createServerSentEvent({ hello: "world" }, "update")));
      controller.close(); // leave this out to keep the stream open for more frames
    },
  });
  event.respondWith(
    new Response(stream, { headers: { "Content-Type": "text/event-stream" } })
  );
});
```

## WebSockets

Every server accepts WebSocket upgrades on every path, and there is no
option to turn this off. An upgrade goes straight to the `websocket` event:
`use()` middleware and `route()` handlers do not run for it.

```javascript
addEventListener("websocket", (event) => {
  event.socket.on("message", (message) => {
    event.socket.send(`Echo: ${message}`);
  });
});
```

If a `websocket` listener throws, the socket is closed with code `1011` and you
get an `error` event.

`event.request` (the handshake converted via the same `toWebRequest()`
every other event already uses) is what a `"websocket"` listener reads to
check the connecting page's `Origin` before accepting — see [Security
model](/servant/security/) for why servant doesn't do this for you.
