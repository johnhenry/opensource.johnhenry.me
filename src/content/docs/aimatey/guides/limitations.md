---
title: "Limitations"
description: "Behaviour to know before relying on retry, caching, conversation history and the middleware stack in aimatey."
sidebar:
  order: 33
---

These apply to the current releases (`aimatey-core` 0.11 and
`aimatey-middleware` 0.7).

## Retry and fallback stop at the first content

`createRetryMiddleware` and the fallback chain of a `Router` cover
`bridge.chatStream()` only until the first part of the answer has arrived. A
stream that fails later ends with the error, because a second try would repeat
text that you already have.

By default the middleware retries only errors marked `isRetryable`. A plain
`Error` thrown by your own backend adapter is not retried: throw an
`AdapterError` with `isRetryable: true`, or pass `shouldRetry`.

With a `Router`, its fallback chain runs first, and the middleware sees only
the router's final error. That error is retryable only for `bridge.chat()` with
two or more backends in the chain. A stream, or a router with a single backend,
is not retried unless your `shouldRetry` allows it.

## Stream errors depend on the frontend format

With the OpenAI, Anthropic, Gemini and Ollama frontends, a failed stream ends with
an error value (`{ error: … }`) instead of a thrown exception. Check for it as well
as using `try`/`catch`.

With the Mistral frontend, check that the stream ended with `data: [DONE]`. When a
provider fails in the middle of an answer, the stream just stops
([issue 422](https://github.com/johnhenry/aimatey/issues/422)).

## Caching

- A request with no `principal` is not cached unless you set `scopeKey`,
  `keyGenerator` or `unidentified: 'share'`.
- Streams are not cached unless you set `cacheStreaming: true`.
- An answer that failed is not stored.
- `ttl` is in milliseconds.

## Conversation history is shared by default

One conversation-history middleware instance holds one history, unless you set
`getSessionKey`. See [Conversation History Middleware](/aimatey/api/middleware#conversation-history-middleware).

## Middleware is fixed after the first request

Register everything with `.use()` before the first call. Later calls to `use()`
throw `Cannot add middleware after stack is locked`.
