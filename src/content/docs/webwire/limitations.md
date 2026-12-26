---
title: "Limitations and traps"
description: "What fails quietly in webwire, traps first: proxy schemes and hosts, trailers, hop-by-hop headers, streaming errors and the one-way body, plus version history."
sidebar:
  order: 5
---

Traps first: behaviour that is deliberate or inherited from Node and the Fetch classes,
that you will not guess from the type signatures, and that tends to fail quietly. This page
describes 0.1.1 on Node 26; older releases behave differently (see
[Version history](#version-history)).

## Traps

### Server side

#### The scheme ignores `X-Forwarded-Proto`

`request.url` starts with `https://` only when `req.socket.encrypted` is true. Behind a
TLS-terminating proxy the connection to your server is plain, so it is `http://`. Code
that branches on `new URL(request.url).protocol` or builds redirects from it is wrong in
that setup. Track the scheme yourself.

#### A listed host header is client input

The value of a `hostHeaders` entry is used as is: a comma-separated list such as
`X-Forwarded-Host: a.com, b.com` (a chain of proxies each appending) is not valid as a
host, so `toWebRequest()` throws the tagged 400. A client-controlled header you list here
is a client-controlled host.

#### A request target can override the host

The URL is `new URL(req.url, "http://" + host)`, so a request target that is itself
absolute or protocol-relative wins: `GET http://other.example/x` and `GET //evil.example/x`
both produce a `request.url` whose host is not the `Host` header. If you route or
authorize on `new URL(request.url).host`, a client can pick it.

#### `GET` and `HEAD` bodies are dropped

For those two methods `request.body` is `null` even if the client sent bytes. The
unread bytes stay on `req`.

#### `CONNECT` and `TRACE` throw an untagged `TypeError`

The `Request` constructor forbids those methods. `toWebRequest()` wraps only a bad URL,
so for these the error has no `.status`. Handle `CONNECT` and `upgrade` on the server's own
events, not through this function.

#### A request body is `req`, and it is read once

The `Request` body is a view over the live `IncomingMessage`. You cannot read it twice,
and nothing has been buffered. Read it before responding (a response sent first can race
the client still uploading on a keep-alive connection, which is why webwire's own tests
read the body inside the handler).

### Response side

#### Trailers are silently dropped if the response has a `content-length`

`res.addTrailers()` only works on chunked responses. A `Response` that you gave a
`content-length` header goes out with a body and no trailers, and no error is raised.
A real `Response` with a string or stream body has no `content-length` unless you add
one, so this bites when you copy headers from elsewhere (a proxy, say).

Trailers are also keyed by the `Response` object. `response.clone()` and a rewrapped
`Response` lose them, `getTrailers()` returning `undefined` for the copy.

#### A failed body still resolves

A source error calls `onError` and then either sends a `500` (nothing had been sent) or
destroys `res`, and **resolves** the promise. `await writeWebResponse(...)` finishing does
not mean the client got the whole body. The default `onError` is `console.error`, so wire
your own to count these. A `Response` whose body was already read takes the same path and
gives the client a `500`. A client disconnect is not reported at all.

#### A real `Response` is always streamed

`response.body` is a `ReadableStream` for any `Response` with a body, so the string and
`Uint8Array` branches inside `writeWebResponse()` are for duck-typed objects only. This
is why a plain `Response` goes out chunked.

#### `101` needs the stand-in

`new Response(null, { status: 101 })` throws before `writeWebResponse()` is reached.
Pass `Object.freeze({ status: 101 })`.

### Client side

#### The body is not carried

`toNodeRequestOptions()` has no body in its result, even for a `POST` `Request`. It also
does not carry an `AbortSignal`, and drops URL credentials (`user:pass@`) and the hash.
Use the `Request` you already have for those.

#### `method` is not normalized when you pass a URL

`{ method: "post" }` stays `post` in `requestOptions`. A `Request` object normalizes
standard methods to upper-case itself.

#### Only the `Request` class you imported counts as a `Request`

The check is `instanceof Request` against the global. A `Request` from a polyfill, or
another realm, is treated as a URL and fails in `new URL()`.

#### A relative URL throws

`toNodeRequestOptions("/x")` is a `TypeError`. There is no base URL option.

### `toWebResponse()`

#### Hop-by-hop headers pass through

`connection`, `keep-alive`, `transfer-encoding` and the rest are copied into the
`Response`'s headers unchanged, and `writeWebResponse()` sends them on. A proxy built from
these functions has to strip them; see [Calling out](/webwire/calling-out/#a-reverse-proxy-end-to-end).

#### The body is not decoded

If the upstream sent `content-encoding: gzip`, the header is copied and the bytes you pass
are whatever you pass. Decompress before wrapping, or forward both untouched.

## Limits

- **HTTP/2 through the compatibility API only.** `toNodeListener()`, `toWebRequest()` and
  `writeWebResponse()` accept `Http2ServerRequest` and `Http2ServerResponse`; the
  stream-level `node:http2` API is not covered.
- **No request building beyond options.** It will not issue a request, follow redirects,
  retry, pool connections, or enforce timeouts.
- **No body parsing**, content negotiation or compression.
- **No hop-by-hop or forwarding-header policy.** Everything is copied; policy is yours.
- **Node 26 or newer** by `engines`. The package is untranspiled ESM.

## Version history

**0.1.1** (2026-12-25)

- A trailers promise that rejects is reported to `onError` and closes the response. Before,
  the client could wait forever, or the process could end.
- `toNodeListener()` answers `500` for a response header that Node refuses to send. Before,
  that ended the process.

**0.1.0** (2026-10-24)

- Added `toNodeListener()`, `toWebRequest()`'s `res` option and
  `writeWebResponse()`'s `method` and `bufferLimit` options.
- `request.signal` can now abort (before, it never did).
- A client disconnect is no longer reported to `onError`.
- `HEAD`, 204, 205 and 304 bodies are cancelled instead of read.
- A body that fails before its first byte gives a `500` instead of a dropped connection.
- HTTP/2 compatibility-API requests and responses work.
- Inbound headers are built from `req.rawHeaders`, so repeated `Set-Cookie` stays separate.

**0.0.1** (2026-10-03)

- `request.url` is `https://` on TLS connections (before, always `http://`).
- `hostHeaders` names are case-insensitive (before, write them lower-case).
- `statusText` is written as the reason phrase.
- `toWebResponse()` accepts a body for 204, 205 and 304 and ignores it (before, `TypeError`).
- `toNodeRequestOptions()` strips IPv6 brackets from `hostname`, returns `port` as a
  number, and returns repeated `set-cookie` headers as an array.

If you are on **0.0.0**, which is what leserve 0.1.0 and dialback 0.1.0 install, none of the
above applies to you.

See [API](/webwire/api/) for exact behaviour of each function and
[Calling out](/webwire/calling-out/) for the patterns that route around these.
