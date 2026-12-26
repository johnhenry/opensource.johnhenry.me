---
title: "Limitations"
description: "What to plan around in dialback: no built-in timeout, reconnecting, request bodies in older Firefox, and routing."
sidebar:
  order: 3
---

These apply to the published package. The
[`dialback/browsermesh` transport](/dialback/browsermesh-transport/#honest-limitations)
has its own list.

## No built-in timeout

`server.fetch()` waits until the agent answers or its connection closes. If you run
your own HTTP server around it, set a limit with the request's signal:

```javascript
try {
  return await server.fetch(new Request(request, { signal: AbortSignal.timeout(15000) }));
} catch (error) {
  if (error.name !== "TimeoutError") throw error;
  return new Response("agent timed out", { status: 504 });
}
```

The agent is told to stop: `request.signal` aborts in its handler.

`listen()` has no time limit of its own. It cancels a request when its client
disconnects.

## Reconnecting

With `reconnect` set, the agent tries again after each failure, always after the same
delay, until you call `close()`. A wrong secret looks the same as a lost
connection, so the agent keeps trying then too.

## Request bodies in older Firefox

Firefox 159 and other older versions have no request-body streams. There, `Server` and
`Agent` read the whole request body into memory before they pass it on, so avoid large
uploads.

## Routing

- The server picks an agent by its `strategy`. A request cannot name an agent
  through `fetch()`.
- WebSocket upgrades are not proxied to the agent.
