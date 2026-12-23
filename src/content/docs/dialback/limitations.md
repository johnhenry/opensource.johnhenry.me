---
title: "Limitations"
description: "What to plan around in dialback: no timeouts or cancellation, one value per response header, reconnecting and closing, handler errors, and routing."
sidebar:
  order: 3
---

These apply to the published package. The
[`dialback/browsermesh` transport](/dialback/browsermesh-transport/#honest-limitations)
has its own list.

## No timeout or cancellation

`server.fetch()` waits until the agent answers or its connection closes. An
agent that never answers leaves the request pending, and aborting the
`Request`'s signal does not end it. Nothing tells the agent to stop working.

If you run your own HTTP server around `server.fetch()`, put your own time
limit on it:

```javascript
let timer;
const timeout = new Promise((resolve) => {
  timer = setTimeout(() => resolve(new Response("agent timed out", { status: 504 })), 15000);
});
const response = await Promise.race([server.fetch(request), timeout]);
clearTimeout(timer);
```

This answers the client; the request stays pending inside the `Server` until
the agent's connection is removed.

## One value per response header

The agent sends response headers as a plain object, so a header that appears
more than once keeps one value. In practice this is `Set-Cookie`: only the
last cookie reaches the client.

## Reconnecting and closing

- Under Node, the default WebSocket transport has no error handler: if the
  server cannot be reached, the process exits, with or without `reconnect`.
  This includes a reconnect attempt while the server is restarting. Run the
  agent under a supervisor that restarts it.
- With `reconnect` set, `agent.close()` does not keep the agent closed: it
  connects again after the delay. Leave `reconnect` off for an agent you need
  to close.
- With a custom `transport`, a first connection that fails emits `error` and
  is not retried. `connection` never settles, and neither does `close()`.
- `listen()` on a port that is already taken does not reject; the error is
  unhandled and ends the process.

## Handler errors

The handler must return a `Promise`. A handler that returns a plain
`Response` crashes the agent, so declare it `async`.

A rejected handler becomes a `500` response. Do not rely on that: an error
message with line breaks, or with characters outside Latin-1, leaves the
connection unable to answer any later request. Catch errors in the handler and
return a `Response`:

```javascript
serve(async (request) => {
  try {
    return await handle(request);
  } catch (error) {
    console.error(error);
    return new Response("Internal Server Error", { status: 500 });
  }
});
```

## Routing

- The server picks an agent by its `strategy`. A request cannot name an agent
  through `fetch()`.
- WebSocket upgrades are not proxied to the agent.
