---
title: "API"
description: "serve(), onWebSocket(), options, global types, and the full exports table."
sidebar:
  order: 1
---

## `serve(handlerOrOptions, maybeHandler)`

Either argument order works:

- `serve(handler, options?)` — handler first, the usual case.
- `serve(options, handler)` — options first,
  [`Deno.serve`](https://docs.deno.com/api/deno/~/Deno.serve)-style (used
  internally by the `leserve` CLI).

### Options

- `port` — port number (default: `8000`)
- `hostname` — hostname (default: `'localhost'`)
- `cert` / `key` — SSL certificate/key for HTTPS (optional). Both are needed:
  with only one of them the server is plain HTTP, with no warning. See
  [HTTPS](/leserve/guides/#https).
- `signal` — an `AbortSignal`; aborting it calls `server.close()`. With a signal
  that is already aborted, the server does not start
- `onListen({ path, port })` — called once the server is listening. `port`
  reflects the port the OS actually bound, which matters when you pass
  `port: 0`.
- `handler` — used when no handler is passed as an argument:
  `serve({ port: 3000, handler })`.

### Return value

`serve()` returns an object with two members and no `close()` method:

- `finished` — a `Promise` that resolves once the server has closed, and rejects
  when it cannot listen.
- `[Symbol.asyncDispose]()` — closes the server and waits for it, so `serve()`
  works with `await using`.

```javascript
import serve from "@johnhenry/leserve";

{
  await using server = serve(() => new Response("ok"), { port: 3000 });
  // ... the server is listening here
} // closed here
```

### Handler function

The handler receives a `Request` and an optional `context` object —
`{ remoteAddress, raw, state }`, where `state` is a fresh `Map` per request
— and returns a `Response`, or a `Promise` that resolves to one.

`request.raw` is the original Node `IncomingMessage` (the same object as
`context.raw`). It is non-enumerable.

A thrown error becomes a response: the error's `status` if it is an integer
from 400 to 599 (with `error.message` as the body), otherwise a `500` with
`Internal Server Error`. The error is logged with `console.error`.

`request.signal` aborts when the client disconnects.

`onListen` is currently the only lifecycle hook `serve()` exposes — there's
no `onRequest`/`onResponse`. To intercept every request/response, wrap your
handler with [`compose()`](/leserve/middleware/#composefns) or write
middleware directly in the `(innerHandler) => (request, ctx) => Response`
shape used throughout this package.

## `onWebSocket(wsHandler)`

A composable WebSocket-upgrade middleware for the `serve()` model — kept
explicit and opt-in rather than automatic. (SSE, routing, and middleware
built on top of `serve()` now live in
[`@johnhenry/servant`](https://github.com/johnhenry/servant), not here.)

```javascript
import serve, { onWebSocket } from "@johnhenry/leserve/serve";

const withWebSocket = onWebSocket((ws, request, context) => {
  ws.on("message", (message) => {
    ws.send(`echo: ${message}`);
  });
});

const handler = withWebSocket((request) => new Response("Hello, World!"));

serve(handler, { port: 3000 });
```

`wsHandler(ws, request, context)` is called once per established connection
with the [`ws`](https://www.npmjs.com/package/ws) `WebSocket` instance, the
original upgrade `Request`, and the handler `context`. Because it follows
the same `(innerHandler) => handler` shape as other `serve()` middleware, it
composes with `compose()` and [`@johnhenry/leserve/auth`](/leserve/middleware/#authentication-middleware)
just like anything else. Order matters: see
[WebSockets with authentication](/leserve/guides/#websockets-with-authentication).

A connection that fails, because of an invalid frame or a message over the size limit
of `ws`, is closed and does not affect the rest of the server. Add an `error` listener
to `ws` if you want to know about it; you don't need one. If `wsHandler` throws or
rejects, its socket is closed with code `1011` and the error is logged. Both need
leserve 0.1.2: [upgrade](/leserve/#upgrading-to-012) if you have an older one.

The function that `onWebSocket()(inner)` returns also has a `fetch` property
pointing at itself; `compose()` results do not.

The lower-level primitive `onWebSocket()` is sugar over —
`upgradeRawSocket(raw)` and the `WEBSOCKET_UPGRADE_RESPONSE` sentinel — is
published separately as `@johnhenry/leserve/websocket`, for a caller that wants to
decide *inline*, inside a single request handler, whether to upgrade,
rather than via `onWebSocket()`'s outer-middleware shape.

## Global types

`Request`, `Response`, `Headers`, `URL`, `URLSearchParams`, and (in modern
Node.js) `WebSocket` are standard Node.js runtime globals (all present on leserve's Node 26 floor) —
available out of the box, not something `@johnhenry/leserve` adds or
polyfills.

## Exports

| Export | Description |
|--------|-------------|
| `@johnhenry/leserve` or `@johnhenry/leserve/serve` | `serve(handler, options?)`, `onWebSocket(wsHandler)` — the recommended default |
| `@johnhenry/leserve/genport` | `genPort()` (named and default export): asks the OS for a free port and resolves to its number |
| `@johnhenry/leserve/body` | `json`, `text`, `form`, `buffer`, `respond`, `error`, `redirect` — see [Middleware & helpers](/leserve/middleware/) |
| `@johnhenry/leserve/auth` | `basicAuth`, `bearerAuth`, `apiKeyAuth` — see [Middleware & helpers](/leserve/middleware/) |
| `@johnhenry/leserve/compose` | `compose(...fns)` — middleware composition |
| `@johnhenry/leserve/test-harness` | `testHandler` — test `serve()`-style handlers without a server |
| `@johnhenry/leserve/websocket` | `upgradeRawSocket(raw)`, `WEBSOCKET_UPGRADE_RESPONSE` — the low-level primitive `onWebSocket()` is sugar over |
| `@johnhenry/leserve/node-request` | `toWebRequest(req, options?)` — converts a raw Node `IncomingMessage` into a Web `Request`, the same conversion `serve()` itself uses (and what `@johnhenry/servable`'s Node adapter reuses instead of reimplementing). A re-export of [webwire](/webwire/) |
| `@johnhenry/leserve/node-to-web` | `toWebResponse(nodeRes, body?)` — converts the response of an outbound `http.request()` into a Web `Response`. A re-export of [webwire](/webwire/) |
| `@johnhenry/leserve/trailers` | `setTrailers(response, trailers)`, `getTrailers(response)` — HTTP trailers, which aren't part of the Fetch `Response` model; `serve()` sends them via `res.addTrailers()` after the body finishes |

## Security model

- **`request.url` comes from the client's `Host` header**, which is not
  validated (it falls back to `localhost` only when the header is absent). Do
  not build redirects, absolute links or access decisions from
  `request.url`'s host unless a proxy in front of `serve()` sets `Host`.
- **The auth middleware only parses credentials.** Your `validate` function
  makes the decision. There is no rate limiting or lockout; compose your own.
- **Bodies are not size-limited by default.** Pass `limit` to
  [`json()`, `text()` or `buffer()`](/leserve/middleware/#request-parsing).
- **TLS is yours.** `cert` and `key` are passed to Node's `https` server;
  leserve does not provision or rotate certificates.

## Limitations

- No routing. Use [letterpress](/letterpress/) or your own dispatch.
- `serve()` has no `onError` and does not expose the Node server. A listen error,
  such as a port already in use, rejects `finished`. If you don't handle that, it
  ends the process:

  ```javascript
  serve(handler, { port: 3000 }).finished.catch((error) => {
    console.error(error.message);
  });
  ```
