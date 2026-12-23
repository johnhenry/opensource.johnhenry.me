---
title: "Guides"
description: "Graceful shutdown, HTTPS, streaming responses, trailers and WebSockets with authentication, using serve()."
sidebar:
  order: 3
---

## Graceful shutdown

Pass an `AbortSignal`. Aborting it stops the server from accepting new
connections, and `server.finished` resolves once the open ones have ended.

```javascript
import serve from "@johnhenry/leserve";

const controller = new AbortController();
process.once("SIGINT", () => controller.abort());

const server = serve(() => new Response("ok"), {
  port: 3000,
  signal: controller.signal,
});

await server.finished;
console.log("closed");
```

A response that is still streaming, or a WebSocket that is still open, keeps
`finished` pending. End those yourself. A signal that is already aborted when
you call `serve()` is ignored.

## HTTPS

Pass both `cert` and `key`. With only one, the server is plain HTTP.

```sh
openssl req -x509 -newkey rsa:2048 -nodes -keyout key.pem -out cert.pem -days 1 -subj /CN=localhost
```

```javascript
import { readFileSync } from "node:fs";
import serve from "@johnhenry/leserve";

serve(() => new Response("secure"), {
  port: 8443,
  cert: readFileSync("cert.pem"),
  key: readFileSync("key.pem"),
  onListen: ({ path }) => console.log(`Listening on ${path}`),
});
```

`onListen`'s `path` starts with `https://`. `request.url` in the handler starts
with `http://` in this release (see
[Limitations](/leserve/api/#limitations)).

## Streaming responses

A `ReadableStream` body is sent as it is produced. Server-sent events are a
stream with the `text/event-stream` content type:

```javascript
import serve from "@johnhenry/leserve";

const events = () => {
  let timer;
  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();
      timer = setInterval(() => {
        controller.enqueue(encoder.encode(`data: ${Date.now()}\n\n`));
      }, 1000);
    },
    cancel() {
      clearInterval(timer);
    },
  });
  return new Response(stream, {
    headers: { "content-type": "text/event-stream", "cache-control": "no-cache" },
  });
};

serve(events, { port: 3000 });
```

When the client disconnects, the stream is cancelled, so release timers and
other resources in `cancel()`. This release also logs an
`ERR_STREAM_PREMATURE_CLOSE` error on the server for it.

## Trailers

A `Response` has no trailers of its own. Attach them with `setTrailers()`, from
`@johnhenry/leserve/trailers`:

```javascript
import serve from "@johnhenry/leserve";
import { setTrailers } from "@johnhenry/leserve/trailers";

serve(() => {
  const response = new Response("hello");
  setTrailers(response, { "x-checksum": "abc" });
  return response;
}, { port: 3000 });
```

The value can also be a `Promise`, which is awaited after the body has been
sent; make sure it resolves. Trailers are dropped if the response has a
`content-length` header.

## WebSockets with authentication

`onWebSocket()` upgrades a request before anything inside it runs. To require
credentials for the upgrade, put the auth middleware outside it:

```javascript
import serve, { onWebSocket } from "@johnhenry/leserve";
import { compose } from "@johnhenry/leserve/compose";
import { bearerAuth } from "@johnhenry/leserve/auth";

const requireAuth = bearerAuth((token) => token === process.env.SECRET);
const sockets = onWebSocket((ws) => {
  ws.on("message", (message) => ws.send(`echo: ${message}`));
});

const handler = compose(requireAuth, sockets, () => new Response("Hello"));

serve(handler, { port: 3000 });
```

With `compose(sockets, requireAuth, app)` instead, upgrade requests never reach
`requireAuth`.

A browser's `WebSocket` cannot set an `Authorization` header. For browser
clients, check a cookie or a query parameter in your own middleware.
