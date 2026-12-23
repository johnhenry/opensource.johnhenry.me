---
title: "API"
description: "createRouter, createRoute, matching rules, HTTPExpression, the request/response tags, createRewriter, createFSRouter, and deconstruct/cook."
sidebar:
  order: 1
---

## `createRouter(init?: RouterInit): Router`

Creates a new router instance.

```typescript
type RouterInit = {
  defaultHandler?: Route;   // no route matched; default: 404 "404 Not Found"
  errorHandler?: (error: Error, request: Request) => Response | Promise<Response>;
                            // a route threw; default: 500
};
```

```javascript
import { createRouter } from "@johnhenry/letterpress";

const router = createRouter({
  errorHandler: (error, request) => {
    console.error("Error:", error);
    return new Response("An error occurred", { status: 500 });
  },
});

router.endpoint`GET /users/:id`(async (request, { params }) => {
  // Handle the request
});
```

Returns a `Router` instance — a function usable as a request handler that
also has an `endpoint` method for defining routes. Its dispatch loop awaits
each handler, so a thrown error inside an `async` handler is caught by the
configured `errorHandler`/`defaultHandler` rather than surfacing as an
unhandled rejection.

The shipped types also list `baseUrl` and `cache`; neither does anything.
Other keys you pass, such as `headers`, `status`, `statusText` and
`streaming`, go to every template route (see `createRoute`), although the types
do not list them. `createRouter()` takes an object: a function argument, which
the types allow, is ignored.

### `router.mount(prefix, subHandler)`

Sends every request under `prefix` to `subHandler`, with the prefix removed
from the path and the query kept. `subHandler` is a `(request, context)`
function, such as another router, or an object with such a `fetch` method. It
receives `context.mountPrefix`. The prefix matches whole segments: `/api`
matches `/api` and `/api/users`, not `/apiary`.

```javascript
import { createRouter } from "@johnhenry/letterpress";

const api = createRouter();
api.endpoint`GET /users`((request, { mountPrefix }) =>
  new Response(`${mountPrefix} ${new URL(request.url).pathname}`));

const app = createRouter();
app.mount("/api", api);

const response = await app(new Request("http://localhost/api/users"));
await response.text(); // "/api /users"
```

## Matching rules

- Routes are tried in the order they were registered; the first match wins.
- The method must match exactly. A `GET` route does not answer `HEAD`.
- A trailing slash counts: `/users/:id` does not match `/users/1/`.
- A parameter is `:` followed by letters, digits or `_`, and matches one path
  segment. There are no wildcard or optional segments. Do not name one
  `method` or `headers`.
- Parameter values are not URL-decoded: `a%20b` stays `a%20b`.
- The path text becomes a regular expression without escaping, so `.` in
  `/file.json` matches any character.
- Write the path literally. A string substituted into a route pattern is
  ignored.

### Header matchers

Add them in brackets after the path. All of them must match.

| Matcher | The header... |
|---------|---------------|
| `[Name]` | is present |
| `[!Name]` | is absent (`!` negates any matcher) |
| `[Name: Bearer *]` | matches the pattern; `*` is any run of characters |
| `[Name=value]` | equals `value` |
| `[Name^=value]` | starts with `value` |
| `[Name$=value]` | ends with `value` |
| `[Name*=value]` | contains `value` |
| `[Name~=regex]` | matches the regular expression; prefix `(?i)` to ignore case |
| `[Name>5]`, `<`, `>=`, `<=` | compares as a number |

## `createRoute(init?: RouteInit)`

Creates a route handler.

```typescript
type RouteInit = {   // or (request) => RouteInit
  headers?: HeadersInit | Headers;
  status?: number;
  statusText?: string;
  streaming?: boolean;
};
```

Returns a function that takes a template literal and returns a `Route` (a
request handler function). `init` can also be a function of the request that
returns those options.

```javascript
import { createRoute } from "@johnhenry/letterpress";

const userRoute = createRoute({ streaming: true })`
HTTP/1.1 200 OK
Content-Type: application/json

{
  "id": ${(_, { params }) => params.id},
  "name": "John Doe",
  "email": "john@example.com"
}
`;
```

A `${null}`/`${undefined}` substitution renders as nothing, matching
ordinary template-literal semantics — the same as a substitution *function*
that returns `undefined`. A substitution function returning a
`ReadableStream`/`Blob`/`ArrayBuffer`/`Uint8Array` streams that content
directly, rather than falling through to `.toString()`. Such a value must be
the whole body: with any other text around it, the route throws.

Substitution values are **not HTML-escaped**. See
[Limitations](/letterpress/#limitations).

### Substitution functions

A substitution function is called with `(request, context)`. In a router,
`context` has `params`, `method` and `headers` (the request's headers), and it
always has `setHeader(name, value)`, `setStatus(status, statusText)`,
`setStatusText(text)` and `response.headers`:

```javascript
router.endpoint`POST /items``${(request, context) => {
  context.setStatus(201, "Made");
  context.setHeader("x-method", context.method);
  return "ok";
}}`;
```

### Template defaults

- The status is `200 OK`, `Content-Type` is `text/html`, and `Content-Length`
  is computed for a text body.
- Status and header lines are read only when the template starts with a status
  line such as `HTTP/1.1 200 OK`. Without one, header lines become part of the
  body.
- Each body line is trimmed, so indentation is lost, inside `<pre>` too.

## `HTTPExpression`

A tagged-template function for matching HTTP requests against a
method/path/header pattern — independent of routing.

```javascript
import { HTTPExpression } from "@johnhenry/letterpress";

const expr = HTTPExpression`GET /users/:id`;

expr.test(new Request("https://example.com/users/123")); // true
expr.exec(new Request("https://example.com/users/123"));
// { id: '123', method: 'GET', headers: Headers {} }
```

It returns `{ test(request), exec(request) }` — not a constructor with
`.method`/`.path`/`.version` properties.

## `createRequest`, `createResponse`

Tagged-template functions for building `Request`/`Response` objects from
raw HTTP-message-shaped template literals.

```javascript
import { createRequest } from "@johnhenry/letterpress";

const request = await createRequest()`
GET /api/users HTTP/1.1
Accept: application/json
`;
```

```javascript
import { createResponse } from "@johnhenry/letterpress";

const response = await createResponse`
HTTP/1.1 200 OK
Content-Type: application/json

{"message": "Hello, World!"}
`;
```

`createRequest` is lenient. It sets `Content-Type` itself when there is a body
(`application/json` or `text/plain` for text), replacing the one you wrote.
Each header line needs a space after the colon, and a value is cut at a second
`": "`. Use `tagRequest` when that matters.

## `tagRequest`, `tagResponse`

Parsers for raw HTTP text that keep the headers as written. `tagRequest` is a
factory, so call it first; `tagResponse` is the tag itself.

```javascript
import { tagRequest, tagResponse } from "@johnhenry/letterpress";

const request = await tagRequest({ baseUrl: "https://api.example.com" })`
POST /users HTTP/1.1
Content-Type: application/vnd.api+json

{"name": "${"Ada"}"}`;

const response = await tagResponse`
HTTP/1.1 201 Created
Set-Cookie: a=1
Set-Cookie: b=2

hi`;
```

The first line must be a full request line (with `HTTP/1.1`) or status line,
otherwise the call rejects with a `TypeError`. `tagRequest()` accepts defaults
for what the text does not say: `headers`, `host`, `baseUrl`, `redirect`,
`credentials`, `mode`, `referrer`, `referrerPolicy` and `signal`. Giving both
`host` and a `Host` header in `headers` throws.

## `createRewriter`

Rewrites requests and responses by rule. It is a separate subpath.

```javascript
import { createRouter } from "@johnhenry/letterpress";
import { createRewriter } from "@johnhenry/letterpress/rewrite";

const router = createRouter();
router.endpoint`GET /api/v2/:rest`((request, { params }) => new Response(params.rest));

const rewriter = createRewriter([
  {
    match: { path: /^\/api\/v1\/(.*)/ },
    action: { rewritePath: "/api/v2/$1", setHeader: { "x-api": "2" } },
  },
]);

const handler = rewriter.middleware(router);
```

A rule is `{ match, action }`. Every rule that matches is applied.

- `match.path`: a `RegExp`, or a string used as a plain prefix (`/api` also
  matches `/apiary`). `match.method`: a method name. A rule with no `match`
  applies to everything.
- `action.setHeader` and `action.removeHeader` apply to the request and to the
  response. `action.setStatus` applies to the response.
- `action.rewritePath` replaces the whole path. With a `RegExp`, it replaces
  the matched part and can use `$1`.

The rewriter has `middleware(next)`, `rewriteRequest(request)`,
`rewriteResponse(response, request)`, `addRule(rule)`, `removeRule(index)` and
`getRules()`. Unlike the constructor, `addRule` turns a string that starts and
ends with `/`, such as `"/api/"`, into a regular expression.

## `createFSRouter`

Routes requests to files in a directory. It is Node only, on its own subpath.

```javascript
import serve from "@johnhenry/leserve";
import { createFSRouter } from "@johnhenry/letterpress/fs";

const files = createFSRouter(new URL("./routes", import.meta.url).pathname);

serve(async (request) =>
  (await files(request)) ?? new Response("Not Found", { status: 404 }),
  { port: 8080 });
```

```text
routes/
  user/
    #id/
      get.mjs       GET /user/42   params.id === "42"
  page/
    index.html      /page
```

- Directories mirror the URL path. A `#name` directory matches any segment and
  puts it in `params.name`.
- In the matched directory it uses `<method>.mjs` (lower-case), then
  `index.html`, then `all.mjs`. `index.html` answers any method.
- A module's default export is called with `(request, { params })`.
- The router resolves to `null` when no directory matches the path, so handle
  that as above. When the directory exists but holds none of those files, it
  calls the second argument of `createFSRouter` (by default a `404`). A handler
  module with a missing import is answered the same way.
- A `#name` directory is chosen over a sibling with the exact name, so do not
  put both `user/#id` and `user/me` in one directory.
- `index.html` is evaluated as JavaScript: a backtick in it is an error, and
  `${...}` runs. It also needs a writable directory, and does not work under a
  `#name` directory.

## `deconstruct`, `cook`

Lower-level utility functions the rest of the library is built on.

`deconstruct` breaks a template literal down into its raw pieces without
evaluating substitutions into a final string:

```javascript
import { deconstruct } from "@johnhenry/letterpress";

const { strings, substitutions, raw } = deconstruct`
POST /api/users HTTP/1.1
Content-Type: application/json

{"name": "${"John Doe"}"}
`;
```

`cook` is deconstruct's inverse — it concatenates a template literal's
strings and substitutions back into a single string:

```javascript
import { cook } from "@johnhenry/letterpress";

const message = cook`GET /api/users/${123} HTTP/1.1`;
// "GET /api/users/123 HTTP/1.1"
```

## Running a server

`@johnhenry/letterpress` does not export a `serve` function. To run a server,
pair it with [leserve](/leserve/) — `import serve from "@johnhenry/leserve"` —
or any server of your choice, as shown in [the quick example](/letterpress/).
