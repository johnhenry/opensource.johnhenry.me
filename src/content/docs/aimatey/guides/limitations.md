---
title: "Limitations"
description: "Behaviour to know before relying on retry, caching, conversation history and the middleware stack in aimatey."
sidebar:
  order: 33
---

These apply to the current releases (`aimatey-core` 0.9 and
`aimatey-middleware` 0.4).

## Retry does not cover streams

`createRetryMiddleware` retries `bridge.chat()`. For `bridge.chatStream()` a
retryable failure calls `onRetry` and waits, but the backend is not called again
and the stream ends with the original error. A `Router` fallback chain is a
separate mechanism.

## Stream errors depend on the frontend format

With the OpenAI and Anthropic frontends, a failed stream can arrive as an error
value in the stream instead of a thrown exception. Check for it as well as
using `try`/`catch`.

## Caching

- A request with no `principal` is not cached unless you set `scopeKey`,
  `keyGenerator` or `unidentified: 'share'`.
- Streams are not cached unless you set `cacheStreaming: true`.
- With a `Router` backend, `cacheStreaming: true` also stores a stream that
  ended in an error, and later identical requests replay it. Leave it off there.
- `ttl` is in milliseconds.

## Conversation history is shared

One conversation-history middleware instance holds one history. See the caution
under [Conversation History Middleware](/aimatey/api/middleware#conversation-history-middleware).

## Middleware is fixed after the first request

Register everything with `.use()` before the first call. Later calls to `use()`
throw `Cannot add middleware after stack is locked`.
