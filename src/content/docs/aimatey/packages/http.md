---
title: "@johnhenry/aimatey-http"
description: "Serve a Bridge over HTTP with Node.js, Express, Fastify, Hono, Koa or Deno, and choose which web pages may use it."
sidebar:
  order: 47
---

A handler takes a `Bridge` and answers requests in the format of its frontend,
with and without streaming.

```bash
npm install @johnhenry/aimatey-http
```

```typescript
import { createServer } from 'node:http';
import { NodeHTTPListener } from '@johnhenry/aimatey-http';

createServer(NodeHTTPListener(bridge)).listen(3000, 'localhost');
```

| Framework | Handler |
|-----------|---------|
| Node.js `http` | `NodeHTTPListener(bridge, options?)` |
| Express | `ExpressMiddleware(bridge, options?)` |
| Fastify | `FastifyHandler(bridge, options?)` |
| Hono | `HonoMiddleware(bridge, options?)` |
| Koa | `KoaMiddleware(bridge, options?)` |
| Deno | `DenoHandler(bridge, options?)` |

The handlers have no login. Everyone who can reach the server uses your API key,
so check who is calling before the handler.

## Allow web pages

A request from a page of another origin gets a 403 before the backend runs.
Another domain, subdomain or port is another origin. List the pages that may use
the server:

```typescript
NodeHTTPListener(bridge, {
  cors: { origin: ['https://app.example.com', 'http://localhost:5173'] }
});
```

| `cors` | Effect |
|--------|--------|
| not set, or `false` | No page of another origin |
| `{ origin: [...] }` | The pages in the list, with credentials |
| `{ origin: (origin) => boolean }` | The pages for which the function returns `true`. An async function allows none |
| `true`, or `{ origin: '*' }` | Every website, without credentials. Anyone whose page one of your users visits can use your key |

Requests that do not come from a web page, such as those of SDKs, curl and other
servers, need nothing. Neither do pages of the server itself, if a reverse proxy
in front of it keeps the `Host` header.

A CORS middleware of your own that runs before the handler decides instead. Give
it a list too: `app.use(cors())` allows every website.

## A server for your own computer

A website can point a name of its own at your computer, and then counts as a page
of the server. `allowedHosts` stops that:

```typescript
NodeHTTPListener(bridge, { allowedHosts: [] }); // only localhost and IP addresses
```

Add the names under which you reach the server, without scheme and port.

## Errors and clients that leave

`onError(error, req, res)` sends your own answer for a failed request. If it sends nothing,
for example because it only logs, the client gets the built-in answer. If it only sets a
status of 400 or higher, that answer has this status and a general text. An `onError` that
answers later [has to return its promise](#an-onerror-that-answers-later), and one that uses
`res.raw` has to answer itself.

If it throws, the Node.js, Hono and Deno handlers log the error and answer with a general text;
the Express, Fastify and Koa handlers pass it to the error handling of the framework.

When a client disconnects, the request to the provider is stopped, and `onError` is
not called (since `aimatey-http-core` 0.6.0). To finish and store an answer for a
client that has left, call the bridge yourself.

When a stream fails after its first part, most frontends send an error event, and the
response then ends normally. If the stream throws instead, as with the Chrome AI
frontend or one of your own, the connection breaks off, so reading the body fails and
the client does not take a part of the answer for all of it. Text that a slow client has
not taken yet, or that is still in the buffer of a `compression` middleware, can be lost
at the break. Before `aimatey-http` 0.5.2, the Node.js, Express, Fastify and Koa handlers
ended such a response normally.

## What clients see of an error

The message of a provider often says what to change, so clients get it when the handler answers with a
4xx, and for an error in a stream. For a 5xx, the HTTP handlers send only the text of the status. That
includes a 403, 404 or 422 of the provider, which they turn into a 500; only a 404 about an unknown model
is a 400 with the message. The proxy of the CLI keeps the status of the provider, and sends the message
for a 5xx too. Before a message goes out, these parts are masked, for example as `org-[id]`:

- numbers of AWS accounts, names of IAM users and roles, and ids of organizations and projects;
- email addresses, addresses in a private network, and home folders;
- keys, also the last characters of a shortened one.

Names of models, parameters, limits and request ids stay.

When the client gets another text, the full error is in the log. If you set `onError`, it gets every
error instead, also one in a stream that has begun. The answer has already started then:
`res.headersSent` is `true`, and what `onError` sends is not used.

:::caution[A list of patterns never finds everything]
Do not rely on the masks for people that you do not know. Send them a fixed sentence.
:::

- **Next.js:** `createChatHandler({ bridge, onlyUserMessages: true })` sends only a fixed sentence for the
  kind of error, also in a stream. Without it, the sentence is in `userMessage`, next to `error`, but
  not in a stream.
- **HTTP handlers:** `userMessage` in the body of every error is that sentence. To send nothing else, use
  `onError`:

  ```typescript
  import { NodeHTTPListener } from '@johnhenry/aimatey-http';
  import { getHTTPStatusCode } from '@johnhenry/aimatey-http-core';
  import { toUserMessage } from '@johnhenry/aimatey-errors';

  NodeHTTPListener(bridge, {
    onError: async (error, req, res) => {
      console.error(error);
      if (res.headersSent) return; // An error in a stream
      res.status(getHTTPStatusCode(error));
      res.send({ error: { message: toUserMessage(error) } });
    },
  });
  ```

  They cannot send the fixed sentence in a stream. For that, write a route of your own.

### A route of your own

`createStreamingResponse()` and `createSSEResponse()` for Next.js mask nothing: without `describeError`, the
client gets the full text of the provider. `describeError` gets the full error and returns the text for
the client:

```typescript
import { createSSEResponse } from '@johnhenry/aimatey-react-nextjs/server';
import { toUserMessage } from '@johnhenry/aimatey-errors';
import { checkRequestOrigin } from '@johnhenry/aimatey-utils';

export async function POST(request: Request) {
  // Refuse pages of other origins
  if (!checkRequestOrigin(request).allowed) return new Response('Forbidden', { status: 403 });

  const stream = bridge.chatStream(await request.json(), {
    signal: request.signal,
    describeError: (error) => {
      console.error(error);
      return toUserMessage(error); // Or maskIdentifiers(error.message)
    },
  });
  return createSSEResponse(stream);
}
```

- `createSSEResponse()` is for the stream of a chat. It writes each object as an event.
- `createStreamingResponse()` is for text and bytes, which it sends as they are. Use it also with a frontend
  that writes complete events, such as `MistralFrontendAdapter`. Since `aimatey-react-nextjs` 0.7.0 it refuses
  other objects with an error; before, the client got `[object Object]`.

`bridge.chat()` does not use `describeError`: it throws the full error, so catch it and answer with one of
the two functions. [Showing errors to users](/aimatey/api/errors#showing-errors-to-users) describes them.

All of this needs `aimatey-http` 0.6.0, `aimatey-http-core` 0.8.0 and `aimatey-react-nextjs` 0.6.0. The
[changelog](https://github.com/johnhenry/aimatey/blob/main/packages/http/CHANGELOG.md) says what
earlier versions sent.

## WebSocket and Next.js

These handlers refuse pages of other origins too. List them in `allowedOrigins`:

```typescript
import { WebSocketServer } from 'ws';
import { attachWebSocketServer } from '@johnhenry/aimatey-http/websocket';
import { createChatHandler } from '@johnhenry/aimatey-react-nextjs/server';

const wss = new WebSocketServer({ port: 3001, host: 'localhost' });
attachWebSocketServer(wss, bridge, { allowedOrigins: ['https://app.example.com'] });
createChatHandler({ bridge, allowedOrigins: ['https://app.example.com'] });
```

- In Deno and Bun, pass the request as the second argument of the WebSocket
  handler, or call `isWebSocketRequestAllowed(request, allowedOrigins, allowedHosts)`
  before the upgrade. Without the request, the handler accepts every page.
- A connection can run five streams at once; `maxConcurrentStreams` changes that. A
  cancelled stream counts until the backend has stopped. A request that comes
  meanwhile waits for its place, and gets an `error` after 10 seconds.
- The Next.js handler sends no CORS headers. A page of another origin that reads
  the answers also needs them, for example from `next.config.js`.

## Next.js requests

Of what a browser sends to `createChatHandler()`, `messages`, `model`, `temperature`, `maxTokens`
and `stream` count. Of a message, `role` and `content` go on as they are: also the role `system`,
and content that is not text, such as images. Limit all this in `transformRequest`:

```typescript
// Only text, and only of the user and the assistant
const onlyText = <T extends { role: string; content: unknown }>(messages: T[]) =>
  messages.filter(
    ({ role, content }) => ['user', 'assistant'].includes(role) && typeof content === 'string'
  );

export const POST = createChatHandler({
  bridge,
  transformRequest: (body) => ({
    ...body,
    messages: onlyText(body.messages),
    model: 'the-model',
    maxTokens: Math.min(Number(body.maxTokens) || 1000, 1000),
  }),
});
```

:::caution[`maxTokens` of the browser counts]
Before `aimatey-react-nextjs` 0.5.0 it had no effect. Set a limit as above if visitors must not
choose it.
:::

For other fields, such as `tools`, make the whole request with `toRequest`, in the format of the
frontend. The Gemini, Generic, Ollama generate and Chrome AI frontends need it, because their
requests look different:

```typescript
// A bridge with GenericFrontendAdapter; onlyText() is from the example above
export const POST = createChatHandler({
  bridge,
  toRequest: async ({ messages }, request) => {
    const user = await getUser(request); // Your own function: reads the session
    return {
      messages: onlyText(messages).map(({ role, content }) => ({ role, content })),
      parameters: { model: 'the-model', maxTokens: 1000 },
      metadata: { requestId: crypto.randomUUID(), timestamp: Date.now(), principal: user.id },
    };
  },
});
```

- Pick the fields one by one. `...body` would pass everything that the browser sends, also
  `metadata` and `tools`.
- `transformRequest` and `toRequest` do not work together.
- When `validate`, `transformRequest`, `toRequest`, `transformChunk` or your function that gives the
  bridge throws, the browser gets a 500 with a general text. The error goes to `onError(error)`,
  which can return another answer, such as a 401, or to the log.
- If `onError` returns nothing, for example because it only logs, the browser gets the built-in answer.
  Before `aimatey-react-nextjs` 0.7.0, it had to return a `Response`, or the request failed.
- An error of `transformChunk` in a stream comes too late for that: the browser gets the general text
  in the stream, with the status 200. The error goes to `onError`, whose answer is not used then, or to the log.
- A request without messages is a 400, also when your function leaves none. `onError` can change that
  answer too.

Before `aimatey-react-nextjs` 0.5.1, the text of an error of `transformChunk` reached the browser, and
a stream without messages had the status 200 and then broke.

Before 0.5.0 there was no `toRequest`, and these four frontends did not work with the handler.

## Upgrading

### An `onError` that answers later

Since `aimatey-http` 0.7.0 and `aimatey-http-core` 0.9.0, the handler sends the built-in answer when `onError` is
done and has sent nothing. One that answers later has to return a promise that waits for its answer:

```typescript
// Before
onError: (error, req, res) => {
  save(error).then(() => {
    res.status(500);
    res.send({ error: 'Sorry' });
  });
};

// Now
onError: async (error, req, res) => {
  await save(error);
  res.status(500);
  res.send({ error: 'Sorry' });
};
```

`return save(error).then(...)` works too. Otherwise the client gets the built-in answer, and yours is lost. If yours
goes directly to the response of the server, for example with `res.raw`, writing it fails with an error, which can
end a Node.js process if nobody catches it. The
[changelog](https://github.com/johnhenry/aimatey/blob/main/packages/http/CHANGELOG.md) has the special cases, such as
a response object of your own.

### Errors in streams

Since `aimatey-http` 0.6.0, `aimatey-http-core` 0.8.0 and `aimatey-react-nextjs` 0.6.0, `onError` is also
called for an error in a stream that has begun. If it counts errors or sends alerts, the numbers go up,
without more requests failing. In the HTTP handlers, `res.headersSent` tells these errors from the others.

### Allowed web pages

Before `aimatey-http` 0.5.0 and `aimatey-http-core` 0.7.0, every website could use
a server that the browser of its visitor can reach, also one on `localhost`.
Upgrade, then list the origins of your own pages. The 403 answer and the log of
the server name the origin and the option to set. If your app has
`app.use(cors())` before the handler, it stays open until you give that a list.

The [release notes](https://github.com/johnhenry/aimatey/releases/tag/%40johnhenry%2Faimatey-http%400.5.0)
have the full migration table and the security advisories.
