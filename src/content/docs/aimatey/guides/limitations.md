---
title: "Limitations"
description: "Behaviour to know before relying on retry, caching, conversation history and the middleware stack in aimatey."
sidebar:
  order: 33
---

These apply to the current releases (`aimatey-core` 0.13 and
`aimatey-middleware` 0.9).

## Retry and fallback stop at the first content

`createRetryMiddleware` and the fallback chain of a `Router` cover
`bridge.chatStream()` only until the first part of the answer has arrived. A
stream that fails later ends with the error, because a second try would repeat
text that you already have.

By default the middleware retries only errors marked `isRetryable`. A plain
`Error` thrown by your own backend adapter is not retried: throw an
`AdapterError` with `isRetryable: true`, or pass `shouldRetry`.

With a `Router`, its fallback chain runs first, and the middleware sees only the
router's final error. Whether that is retried depends on the strategy:

- `sequential` (the default) and every stream: the last backend that was tried
  decides. If it failed for good, nothing is retried, even if the first one could
  answer a second attempt.
- `parallel` with `bridge.chat()`: one retryable failure among the backends is
  enough.

Before `aimatey-core` 0.11.1, a `Router` hid some retryable errors, for example with a
single backend. After an upgrade, expect more calls to your providers if you use both.

## Stream errors depend on the frontend format

With the OpenAI, Anthropic, Gemini and Ollama frontends, a failed stream ends with
an error value (`{ error: … }`) instead of a thrown exception. Check for it as well
as using `try`/`catch`.

The Mistral frontend yields text, so its error is an event too:
`data: {"object":"error","message":…}`, and no `data: [DONE]` follows. Before
`aimatey-frontend` 0.7.2, the stream just stopped.

The format of the Chrome AI frontend has no place for an error, so its stream throws an
`AdapterError`. Before `aimatey-frontend` 0.7.3, it just stopped.

## Caching

- A request with no `principal` is not cached unless you set `scopeKey`,
  `keyGenerator` or `unidentified: 'share'`.
- Streams are not cached unless you set `cacheStreaming: true`.
- An answer that failed is not stored. Before `aimatey-core` 0.13.0, with the
  Generic frontend and `cacheStreaming: true`, a stream that broke after its first text was stored
  as a whole answer.
- `ttl` is in milliseconds.

## Conversation history is shared by default

One conversation-history middleware instance holds one history, unless you set
`getSessionKey`. See [Conversation History Middleware](/aimatey/api/middleware#conversation-history-middleware).

## Local models remember nothing

Send the whole conversation with each request, also to a backend that runs the model
in your process. See [Native backends](/aimatey/packages/native#llamacpp).

## Middleware is fixed after the first request

Register everything with `.use()` before the first call. Later calls to `use()`
throw `Cannot add middleware after stack is locked`.
