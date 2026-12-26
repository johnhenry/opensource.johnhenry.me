---
title: "API"
description: "Server and Agent — constructors, options, methods and events — plus subpath exports, browser and Deno usage, TypeScript and security."
sidebar:
  order: 1
---

## `Server`

The `Server` class handles incoming HTTP requests and manages WebSocket
connections to agents.

### Constructor

```javascript
new Server(defaultHandler, options)
```

- `defaultHandler` (optional) — `(request) => Response`, or a `Promise` of
  one, used when no agent is connected. Without it the server answers with an
  empty `200`.
- `options`:
  - `strategy` (optional) — agent selection strategy. Default `"first"`.
    One of `"first"`, `"last"`, `"random"`, `"round-robin"`, `"last-used"`
    (the agent that most recently completed a request/response cycle), or
    `"most-recent"` (the agent that most recently connected).
  - `secret` — a string used for authentication between the server and
    agents. **Required** unless `allowUnauthenticatedAgents` is set — the
    constructor throws otherwise, since without a secret the server has
    nothing to validate an agent handshake against and would accept any
    agent unverified.
  - `allowUnauthenticatedAgents` (optional) — set to `true` to explicitly
    opt out of the `secret` requirement and accept any agent handshake
    with no verification. Default `false`.
  - `handshakeTimeout` (optional) — with a `secret`, how many milliseconds a
    connection may take to complete the agent handshake before the server
    closes it. Default `10000`; `0` turns it off.
  - `log` (optional) — an integer log level (0–4). Default `0`.

### Methods

- `addConnection(connection)` — registers a WebSocket-like connection
  (anything implementing `send`/`addEventListener`/`close`) as a candidate
  agent connection and starts consuming its messages. Returns a `Promise`
  resolving to the connection.
- `removeConnection(connection)` — unregisters a connection. Any request
  still in flight against it is rejected instead of hanging forever.
- `removeConnectionById(id)` / `removeConnectionByIndex(index)` — the same,
  selecting the connection by agent id or position.
- `getConnectionById(id)` / `getConnectionByIndex(index)` — return
  `undefined` if not found.
- `fetch(request)` — handles an incoming HTTP request, returns a `Promise`
  resolving to a `Response`. When `request.signal` aborts, the promise rejects
  with the signal's reason (or the response body fails, if it has started) and
  the agent is told to stop.
- `setStrategy(newStrategy)` — throws on an unrecognized value.
- `listen(port)` — Node only. Starts an HTTP server and a WebSocket server on
  `port`: HTTP requests are handed to `fetch()` and WebSocket connections are
  registered with `addConnection()` (and removed with `removeConnection()`
  when they close). A client that disconnects cancels its request. Returns a
  `Promise` that resolves once the port is bound, and rejects when it is taken;
  throws if the server is already listening. Node only: in a browser or
  worker bundle it rejects. The Node `req`/`res` to
  `Request`/`Response` conversion is [`@johnhenry/webwire`](/webwire/)'s
  `toWebRequest()`/`writeWebResponse()`, with `X-Forwarded-Host` taking
  priority over `Host` for the URL the agent sees. A request that cannot be
  turned into a `Request` gets an error response instead of a hung socket.
- `close()` — closes every agent connection, rejects requests still in
  flight, and stops the servers started by `listen()`. Returns a `Promise`.
  Calling it on a server that is not listening is not an error.

### Properties

- `listening` — `true` while `listen()`'s servers are running.
- `strategy` — gets or sets the current agent selection strategy (setting
  validates the same way as `setStrategy`).
- `fetch` — a bound version of the `fetch` method, usable directly with
  HTTP server libraries.

### A note on authentication

The `secret` option is a single shared secret compared (in constant time)
against whatever every agent sends in its handshake — there's no
per-agent identity, rotation, or session/token model. That's an
intentional simplification for now, not an oversight. With a `secret`, a
connection is routed no requests, and its other messages are ignored, until its
handshake has presented the secret. If you need
per-agent credentials or anything more sophisticated, put this behind your
own auth layer (a reverse proxy or VPN in front of the WebSocket port)
rather than expecting dialback to provide it.

`secret` is required precisely because omitting it isn't a safe default —
a `Server` with no secret configured would accept a handshake from *any*
agent with no verification at all. If that's genuinely what you want
(local development, or a deployment secured entirely at the network
layer), pass `allowUnauthenticatedAgents: true` explicitly so it's visible
in the code that authentication was deliberately skipped, not merely
forgotten.

If a shared secret genuinely isn't enough — you need to tell agents apart,
not just confirm they're *some* trusted agent — see [the
`dialback/browsermesh` transport](/dialback/browsermesh-transport/), which
swaps this model for real per-agent Ed25519 identity.

## `Agent`

The `Agent` class connects to a `Server` and handles proxied requests.

### Constructor

```javascript
new Agent(address, options)
```

- `address` — a string WebSocket address of the server to connect to (or
  whatever address shape a custom `transport` expects).
- `options`:
  - `reconnect` (optional) — milliseconds to wait before reconnecting after
    the connection closes. Read [Limitations](/dialback/limitations/#reconnecting)
    before relying on it.
  - `log` (optional) — integer log level (0–4).
  - `secret` (optional) — authentication string, matched against the
    server's own `secret`.
  - `onRequest` (optional) — `(request)`, run before the handler. Return a
    `Request` to replace the incoming one, or nothing to keep it. It may be
    `async`. If it throws, that request gets a `500`.
  - `onResponse` (optional) — `(request, response)`, run after the handler.
    Return a `Response` to replace it, or nothing to keep it. It may be
    `async`.
  - `transport` (optional) — `(address) => Promise<Connection>`. When
    provided, used instead of `new WebSocket(address)` to establish the
    connection — see [the `dialback/browsermesh`
    transport](/dialback/browsermesh-transport/).

```javascript
const agent = new Agent("ws://localhost:8082", {
  secret: "shared-secret",
  onRequest: (request) => {
    const headers = new Headers(request.headers);
    headers.set("x-via-agent", "1");
    return new Request(request, { headers });
  },
  onResponse: (request, response) => {
    const headers = new Headers(response.headers);
    headers.set("x-served-by", "my-agent");
    return new Response(response.body, { status: response.status, headers });
  },
});
```

### Methods

- `serve(handler)` — sets the request handler function. `handler` is called
  with a `Request` and a context object, and returns a `Response` or a
  `Promise` of one. `request.signal` aborts when the server cancels the request
  or the connection closes.
- `close()` — closes the connection to the server, stops reconnecting, and emits
  `close`. Returns a `Promise`. `await using` calls it too (`Symbol.asyncDispose`).

The context object passed to the handler is:

- `id` — the request id.
- `proxy` — `{ agentId, requestId }`.
- `state` — an empty `Map`, new for each request.

If the handler throws, the client gets `500 Internal Server Error` without the
error's message, and the error is emitted as an `error` event.

### Events

`Agent` is an event emitter with two events:

- `error` — a connection that failed, a handler or `onRequest` that threw, or a
  request or response body that failed part way.
- `close` — emitted by `close()`.

Without an `error` listener these errors are dropped, so attach one:

```javascript
agent.on("error", (error) => console.error(error));
```

### Properties

- `connection` — a `Promise` resolving to the connection once the agent has
  sent its handshake. The server sends no reply, so it also resolves when the
  secret is wrong; the server then closes the connection. It rejects when the
  first connection fails and `reconnect` is not set, and when you call `close()`
  while the agent is connecting.
- `serve` — a bound version of the `serve` method.

## Subpath exports

| Import | Exports |
| --- | --- |
| `@johnhenry/dialback` | `Server`, `Agent` |
| `@johnhenry/dialback/server` | `Server` (also the default export), `LOG_LEVELS` |
| `@johnhenry/dialback/agent` | `Agent` (also the default export), `LOG_LEVELS`, `upgradeWebSocket` |
| `@johnhenry/dialback/browsermesh` | [the browsermesh transport](/dialback/browsermesh-transport/) |
| `@johnhenry/dialback/handshake` | [its handshake](/dialback/browsermesh-transport/#using-the-handshake-directly) |

`LOG_LEVELS` is `{ NONE: 0, ERROR: 1, WARN: 2, INFO: 3, DEBUG: 4 }`.

`upgradeWebSocket()` does not upgrade anything: it returns a plain `200`
response. In Deno, use `Deno.upgradeWebSocket()` as below.

## Browser usage

Both classes bundle for the browser with no Node built-ins. The bundler picks
the browser files through the `imports` map in the package's `package.json`,
and the agent uses the page's own `WebSocket`, so a tab can be an agent with
no custom transport:

```javascript
import { Agent } from "@johnhenry/dialback";

const { serve } = new Agent("wss://tunnel.example.com", {
  reconnect: 1000,
  secret: "shared-secret",
});

serve(async () => new Response("answered by this tab"));
```

A secret shipped in page code is readable by anyone who can load the page.

A `Server` also runs in a browser or worker when driven with `fetch()` and
`addConnection()`. `listen()` rejects there.

## Usage with Deno

```javascript
import { Server } from "npm:@johnhenry/dialback";

const server = new Server(() => new Response("no responder", { status: 500 }), {
  secret: "shared-secret",
});
Deno.serve({ port: 8082 }, (req) => {
  if (req.headers.get("upgrade") !== "websocket") {
    return server.fetch(req);
  }
  const { socket: connection, response } = Deno.upgradeWebSocket(req);
  server.addConnection(connection);
  connection.addEventListener("close", () => server.removeConnection(connection));
  return response;
});
```

The `Agent` side is unchanged from Node.

## TypeScript

The package ships declarations for `Server`, `Agent` and their options, and for
every subpath. `Agent#connection` is typed `Promise<Connection> | null`, so strict
code needs a null check before `.then()`. The declarations list an `abort` option
on `Agent`, which is never called; use `request.signal` in the handler.

## Security

- `listen()` serves plain HTTP and `ws://`. The secret and every proxied
  request travel unencrypted unless you terminate TLS in front of it and have
  agents connect with `wss://`.
- One secret is shared by all agents. To revoke one agent you have to change
  it for all of them.
- `listen()` accepts agent connections and public HTTP on the same port.
  Limit who can open a WebSocket to it (firewall, VPN, or an authenticating
  proxy) and do not rely on the secret as the only barrier.
