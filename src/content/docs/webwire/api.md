---
title: "API"
description: "Every export of @johnhenry/webwire: toNodeListener, toWebRequest, toWebResponse, writeWebResponse, toNodeRequestOptions, setTrailers and getTrailers, with signatures, options, return values and errors."
sidebar:
  order: 2
---

Everything here is exported from the package root and from its own subpath: five
conversion and listener functions, and the trailer pair. Types are in
`index.d.ts`. This page describes 0.1.1; see
[Version history](/webwire/limitations/#version-history) for older releases.

| Export | Subpath | Direction |
|---|---|---|
| `toNodeListener` | `@johnhenry/webwire/to-node-listener` | `(request, info) => Response` handler → Node `request` listener |
| `toWebRequest` | `@johnhenry/webwire/to-web-request` | server `IncomingMessage` → `Request` |
| `toWebResponse` | `@johnhenry/webwire/to-web-response` | client `IncomingMessage` → `Response` |
| `writeWebResponse` | `@johnhenry/webwire/write-web-response` | `Response` → `ServerResponse` |
| `toNodeRequestOptions` | `@johnhenry/webwire/to-node-request-options` | `Request` or URL → `http.request()` options |
| `setTrailers`, `getTrailers` | `@johnhenry/webwire/trailers` | attach and read `Response` trailers |

## `toNodeListener(handler, options?)`

```ts
function toNodeListener(
  handler: (request: Request, info: NodeListenerInfo) =>
    Response | { status: 101 } | Promise<Response | { status: 101 }>,
  options?: {
    onError?: (error: Error) => void;
    hostHeaders?: string[];
    attachRaw?: boolean;
    bufferLimit?: number;
  },
): (req, res) => Promise<void>;
```

Wraps a fetch-style handler as a listener for `http.createServer()`,
`https.createServer()` or `http2.createServer()`. It is `toWebRequest()` (with
`res`, so `request.signal` aborts when the client disconnects) followed by
`writeWebResponse()`.

```js
import http from "node:http";
import { toNodeListener } from "@johnhenry/webwire";

http.createServer(toNodeListener((request, info) =>
  Response.json({ url: request.url, from: info.remoteAddress }),
)).listen(8000);
```

`info` is `{ remoteAddress, remotePort, localAddress, localPort, encrypted }`.

- A request whose URL `toWebRequest()` rejects gets a `400 Bad Request`.
- A handler that throws or rejects, or returns something that is not a
  response, gets a `500 Internal Server Error`. If it failed only because the
  client had already disconnected, nothing is sent or reported.
- `onError` receives those errors and response body errors. It defaults to
  `console.error`.
- `hostHeaders` and `attachRaw` go to `toWebRequest()`, `bufferLimit` to
  `writeWebResponse()`.

## `toWebRequest(req, options?)`

```ts
function toWebRequest(
  req: import("http").IncomingMessage | import("http2").Http2ServerRequest,
  options?: {
    attachRaw?: boolean;
    hostHeaders?: string[];
    res?: import("http").ServerResponse | import("http2").Http2ServerResponse;
  },
): Request;
```

Converts the `req` of `server.on("request", (req, res) => ...)` into a Web `Request`.
Synchronous.

**Options**

- `attachRaw` (`boolean`, default `false`): attach `req` to the `Request` as a
  non-enumerable `.raw` property, so middleware can reach the socket (for WebSocket
  upgrades, say). It does not show up in `Object.keys()`.
- `hostHeaders` (`string[]`, default `["host"]`): header names to read the host from,
  in priority order. The first one present with a non-empty value wins; if none is
  present, the HTTP/2 `:authority` is used, and failing that `localhost`. A reverse
  proxy usually wants `["x-forwarded-host", "host"]`. Names are matched
  case-insensitively.
- `res`: the matching response object. With it, `request.signal` also aborts when the
  response closes before it finishes, which means the client disconnected. Without it
  the signal aborts only while the request body is still arriving, so for a `GET` it
  never fires. `toNodeListener()` passes it for you.

**How the `Request` is built**

- The URL is `new URL(req.url, scheme + "://" + host)`. The scheme is `https` when
  `req.socket.encrypted` is true and `http` otherwise; under HTTP/2 it is the
  `:scheme` pseudo-header. `X-Forwarded-Proto` is never consulted. An absolute-form
  request target (`GET http://other/x`) or a `//host/path` target replaces the host.
- The method is copied from `req`. Headers are built from `req.rawHeaders`, so a
  repeated inbound `Set-Cookie` stays separate (`request.headers.getSetCookie()`
  returns each one) and other repeats are comma-joined. HTTP/2 pseudo-headers
  (`:method`, `:path`, ...) are dropped.
- For any method other than `GET` and `HEAD`, the body is `req` itself (with
  `duplex: "half"`), so it is streamed, not buffered, and reading it consumes `req`. `GET`
  and `HEAD` requests have `request.body === null`, even if the client sent a body.

**Errors**

- If `req.url` does not form a valid URL, throws an `Error` with `message` `Invalid request URL: <req.url>`,
  `.status = 400` and `.cause` set to the original `TypeError`.
- Anything the `Request` constructor rejects is not wrapped. For example, a `CONNECT`
  or `TRACE` request throws a plain `TypeError` (`'CONNECT' HTTP method is unsupported`),
  with no `.status`.

## `toWebResponse(nodeRes, body?)`

```ts
function toWebResponse(
  nodeRes: import("http").IncomingMessage,
  body?: BodyInit | null,
): Response;
```

Converts the response Node gives you from an **outbound** `http.request()` (the `res` in
`http.request(url, (res) => ...)`) into a Web `Response`. Synchronous.

It copies `statusCode`, `statusMessage` (as `statusText`) and the headers, and wraps
whatever you pass as `body`. **It never reads `nodeRes`.** Buffer it, stream it, transform
it, or omit it, and pass the result in. An omitted or `null` body gives a bodyless
`Response`.

Header handling: array-valued headers (`set-cookie` is the one Node gives you as an
array) are appended one by one, so `response.headers.getSetCookie()` returns every
cookie; other headers are set as given.

**Errors**: none of its own, but the `Response` constructor is strict and its errors
pass straight through:

- For 204, 205 and 304 the body is ignored (passed as `null`), so these do not
  throw.
- A status outside 200 to 599 (a `1xx`) throws `RangeError`.
- A body the `Response` constructor does not accept throws `TypeError`. A Node
  `Readable` is accepted (it is an async iterable); a web `ReadableStream` must yield
  `Uint8Array` chunks, not strings.

## `writeWebResponse(response, res, options?)`

```ts
function writeWebResponse(
  response: Response | { status: 101 },
  res: import("http").ServerResponse | import("http2").Http2ServerResponse,
  options?: {
    onError?: (error: Error) => void;
    method?: string;
    bufferLimit?: number;
  },
): Promise<void>;
```

Writes a `Response` out through a `ServerResponse`: status, headers, body, trailers,
then `res.end()`. Resolves when the response has been written. Call it once per `res`.

**Status.** `res.statusCode` is set from `response.status`. A non-empty
`response.statusText` is also written as the reason phrase (HTTP/1.1 only; HTTP/2
has none); an empty one uses Node's default phrase for the code.

**Headers.** Same-named headers are collected and passed to `res.setHeader()` as an
array, so repeated `Set-Cookie` headers go out as separate header lines instead of one
comma-joined line.

**Body.** For a real `Response`, `response.body` is a `ReadableStream` (or `null`),
which is piped to `res` with backpressure. For a `HEAD` request, and for status 204,
205 and 304, the body is cancelled without being read. The function also accepts duck-typed
objects whose `body` is a string, a `Uint8Array`, a Node `Readable` (anything with
`.pipe()`), or anything else (written via `String()`). Those shapes only come up when
you pass your own object instead of a `Response`.

**Trailers.** After the body is written, if `getTrailers(response)` returned a promise,
it is awaited, converted with `new Headers(...)`, and sent with `res.addTrailers()`
before `res.end()`. See [`setTrailers()`](#settrailersresponse-trailers--gettrailersresponse).

**`status === 101`.** Returns immediately without touching `res`. A real `Response`
cannot have that status (the constructor throws outside 200 to 599), so pass a duck-typed
`Object.freeze({ status: 101 })` to signal "a WebSocket upgrade, handled elsewhere".

**Options**

- `onError(error)`: called, not thrown, when the response body fails: the source
  stream errors, or the body was already read. Defaults to
  `console.error("Error streaming response body:", err)`. If nothing has been sent,
  the client gets a `500 Internal Server Error`; otherwise the connection is destroyed.
  Either way the returned promise **still resolves**. Trailers that fail are reported
  the same way. A client disconnect is not an
  error: the body is cancelled and `onError` is not called.
- `method`: the request method, used to skip the body for `HEAD`. Defaults to
  `res.req.method`, so you rarely pass it.
- `bufferLimit` (bytes, default `0`): a streamed body that ends within the limit is
  sent with `content-length` instead of chunked. Ignored when the response already has
  a `content-length` or carries trailers. Nothing is sent until the body ends or
  passes the limit, so leave it at `0` for server-sent events and other live streams.

**Errors.** `res.setHeader()` throws for an invalid header name or value (for example
`ERR_INVALID_HTTP_TOKEN`), which rejects the promise. A failing body does not; use
`onError`. `toNodeListener()` catches the rejection, reports it to its own `onError` and
sends a `500`.

## `toNodeRequestOptions(requestOrUrl, options?)`

```ts
function toNodeRequestOptions(
  requestOrUrl: Request | string | URL,
  options?: { method?: string; headers?: HeadersInit },
): {
  url: URL;
  isHTTPS: boolean;
  requestOptions: {
    hostname: string;
    port: number;
    path: string;
    method: string;
    headers: Record<string, string | string[]>;
  };
};
```

Converts a `Request`, or a bare URL plus `{ method, headers }`, into the pieces for an
outbound `http.request()` / `https.request()` call. Synchronous. It returns **plain data,
not a live request**, so you choose when and how to issue it.

- If `requestOrUrl` is a `Request` (checked with `instanceof Request`), its URL, method
  and headers are used and `options` is ignored.
- Otherwise it is passed to `new URL()`, with `options.method` (default `"GET"`) and
  `options.headers` (any `HeadersInit`).

**Return value**

- `url`: the parsed `URL`.
- `isHTTPS`: `url.protocol === "https:"`. Any other protocol (`ws:`, `ftp:`) is `false`.
- `requestOptions.hostname`: `url.hostname` with IPv6 brackets stripped (`[::1]` becomes
  `::1`).
- `requestOptions.port`: always a number: the URL's explicit port, else `443` or `80`.
- `requestOptions.path`: pathname plus search. The hash is dropped.
- `requestOptions.method`: as given. It is **not** upper-cased when you pass lower-case
  to `options.method`.
- `requestOptions.headers`: a plain object with lower-case keys. A `Headers` instance is
  not accepted by `http.request()` as it is, which is why this conversion exists.
  Repeated `set-cookie` headers are an array (one element per header).

**Errors**: `new URL()` throws `TypeError` (`ERR_INVALID_URL`) for a relative or
unparseable URL. Nothing is validated beyond that.

**What it does not carry**: the request body, URL credentials (`user:pass@`), and
the abort signal. See [Calling out](/webwire/calling-out/).

## `setTrailers(response, trailers)` / `getTrailers(response)`

```ts
function setTrailers(
  response: Response,
  trailers: HeadersInit | Promise<HeadersInit>,
): void;

function getTrailers(response: Response): Promise<HeadersInit> | undefined;
```

HTTP trailers are not part of the Fetch model: a `Response` has no `trailers`.
`setTrailers()` attaches some to a `Response` you are about to return, held in a
module-level `WeakMap` keyed by that `Response` object. `getTrailers()` returns the
(always promise-wrapped) value, or `undefined` if none were set. `writeWebResponse()`
is the consumer.

Pass a `Promise` when the trailer is computed from the streamed body, such as a running
checksum or `Server-Timing`. It is awaited only after the body has finished. If it
rejects, or Node refuses a trailer, `onError` gets the error and the connection is
destroyed, or the client gets a `500` if nothing has been sent yet. Calling
`setTrailers()` again on the same `Response` replaces the earlier value.

Trailers only travel on chunked responses; see
[Limitations](/webwire/limitations/#trailers-are-silently-dropped-if-the-response-has-a-content-length).
