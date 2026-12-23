---
title: "Middleware & helpers"
description: "Body parsing, response helpers, authentication middleware, middleware composition, and the test harness."
sidebar:
  order: 2
---

Everything on this page is built around the same `(Request) => Response`
handler shape `serve()` expects, so it all composes with `compose()` and
with each other.

## Body parsing & response helpers

```js
import { json, text, form, buffer, respond, error, redirect } from "@johnhenry/leserve/body";
```

### Request parsing

A request body can be read once, so pick one of these for a given request.
Calling a second one on the same request throws.

```js
await json(request);                    // parse JSON
await json(request, { limit: 1024 });   // parse JSON, at most 1024 bytes
await text(request);                    // read as text
await text(request, { limit: 1024 });   // read as text, at most 1024 bytes
await form(request);                    // parse FormData
await buffer(request);                  // ArrayBuffer
```

Only `json()` and `text()` take `limit` (bytes); `form()` and `buffer()` read
the whole body, whatever its size. With a `limit`, the body is counted as it
streams in, and going over it throws an error with `status: 413`, which
`serve()` turns into a `413` response. `limit: 0` means no limit.

Invalid JSON throws a `SyntaxError` with no `status`, so `serve()` answers
`500`. Catch it to answer `400`:

```js
import { json, respond, error } from "@johnhenry/leserve/body";

const handler = async (request) => {
  let data;
  try {
    data = await json(request, { limit: 1024 });
  } catch (err) {
    if (err.status === 413) throw err;
    return error("Invalid JSON", 400);
  }
  return respond(data);
};
```

### Response helpers

```js
respond({ ok: true })               // → 200 JSON response
respond({ id: 1 }, { status: 201 }) // → 201 JSON response
error("Not found", 404)             // → 404 JSON error
redirect("/login")                  // → 302 redirect
```

## Authentication middleware

```js
import { basicAuth, bearerAuth, apiKeyAuth } from "@johnhenry/leserve/auth";
```

Each factory takes a validation function and returns a handler wrapper:

```js
const requireAuth = bearerAuth(async (token) => token === process.env.SECRET);
const handler = requireAuth((request) => respond({ ok: true }));
```

### `basicAuth(validate)`

```js
basicAuth(async (username, password, request) => {
  return username === "admin" && password === "secret";
});
```

### `bearerAuth(validate)`

```js
bearerAuth(async (token, request) => {
  return token === process.env.API_TOKEN;
});
```

### `apiKeyAuth(validate, options?)`

```js
apiKeyAuth(async (key, request) => {
  return key === process.env.API_KEY;
}, { header: "x-api-key" }); // default header
```

The scheme name is matched exactly (`Bearer `, `Basic `), so a lower-case
`authorization: bearer …` gets a `401`.

A malformed (non-base64) `Authorization: Basic` header, or one missing the
`:` separator, correctly returns `401` rather than throwing a raw 500.

## Middleware composition

```js
import { compose } from "@johnhenry/leserve/compose";
```

Chain middleware and a base handler — all in the `(Request) => Response`
shape used by `serve()` — into a single handler:

```js
const app = compose(withCache(), requireAuth, handler);
serve(app, { port: 3000 });
```

### `compose(...fns)`

- Each middleware has the signature `(next) => (request, ctx) => Response`.
- The last argument is the base handler: `(request, ctx) => Response`.
- Middleware run in the order passed, each wrapping the next, with the base
  handler innermost — the same composition order used by `onWebSocket()`
  and `@johnhenry/leserve/auth`.

## Test harness

```js
import { testHandler } from "@johnhenry/leserve/test-harness";
```

Test `(Request) => Response` handlers without starting a server:

```js
import { describe, it } from "node:test";
import assert from "node:assert";

const app = testHandler(myHandler);

const res = await app.get("/users");
assert.strictEqual(res.status, 200);

const res2 = await app.post("/users", { name: "Ada" });
const body = await res2.json();
assert.strictEqual(body.name, "Ada");
```

Methods: `app.get()`, `app.head()`, `app.post()`, `app.put()`, `app.patch()`,
`app.delete()`. Objects and strings passed as a body are auto-serialized
with the appropriate `content-type`. `FormData`, `ArrayBuffer` and
`Uint8Array` are passed through. Other body types, such as `URLSearchParams`
and `Blob`, are turned into JSON by these methods; send them by calling `app`
itself, which takes a path and a `Request` init:

```js
await app("/login", { method: "POST", body: new URLSearchParams({ user: "ada" }) });
```

`testHandler(handler, { base, context })` takes two options: `base` is the URL
that paths are resolved against (default `http://localhost`), and `context` is
passed to the handler as its second argument. It is `undefined` unless you set
it, so a handler that reads `context.state` needs
`{ context: { state: new Map() } }`.

The harness calls the handler directly, so a thrown error rejects instead of
becoming a `500`.
