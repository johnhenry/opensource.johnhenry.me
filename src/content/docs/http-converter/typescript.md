---
title: "TypeScript"
description: "Using http-converter's type definitions, including native Request/Response typing."
sidebar:
  order: 4
---

`@johnhenry/http-converter` includes TypeScript type definitions in
`types.d.ts`.

## Using with TypeScript

```typescript
import * as http from '@johnhenry/http-converter';
import type { HttpRequest, HttpResponse, HarEntry } from '@johnhenry/http-converter';

// Type-safe request creation
const request: HttpRequest = {
  method: 'POST',
  url: '/api/users',
  headers: {
    'content-type': 'application/json'
  },
  body: JSON.stringify({ name: 'Test' })
};

// Convert with full type inference
// curl.fromRequest and har.fromRequest always return a Promise
const curl: string = await http.curl.fromRequest(request);
const har: HarEntry = await http.har.fromRequest(request);
```

## Native Request/Response support

The library supports both custom HTTP objects and native Web API
`Request`/`Response` objects:

```typescript
// Using native Request
const request = new Request('https://api.example.com', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({ data: 'test' })
});

// Convert native Request to cURL
const curl = await http.curl.fromRequest(request);

// Using native Response
const response = new Response('{"success":true}', {
  status: 200,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Convert native Response to HAR. Read it into an HttpResponse first:
// har.fromResponse does not read a native Response body.
const harEntry = await http.har.fromResponse(
  await http.fetch.toResponse(response)
);
```

## Type definitions

The root export has these types:

- `HttpRequest`, `HttpResponse` — the plain request and response objects
- `HarEntry` — HAR format entry, with `HarRequest`, `HarResponse`,
  `HarCookie`, `HarHeader`, `HarQueryParam`, `HarPostData`,
  `HarPostDataParam`, `HarContent`, `HarTimings`
- `CurlOptions`, `FetchOptions`, `HarOptions`, `StringifyOptions` —
  conversion options
- `ParsedBody` — the result of `body.parseBody`
- `AllFormatsOptions`, `AllFormatsResult` — for `allFormats`
- `RandomMethodOptions`, `RandomPathOptions`, `RandomHeadersOptions`,
  `RandomBodyOptions`, `RandomRequestOptions` — for the random generators

The options of `har.toRequest` are exported by the `har` subpath only:

```typescript
import type { HarToRequestOptions } from '@johnhenry/http-converter/har';
```

## Module types

Each module has typed exports:

```typescript
import * as string from '@johnhenry/http-converter/string';
import * as har from '@johnhenry/http-converter/har';
import * as curl from '@johnhenry/http-converter/curl';
import * as fetchConv from '@johnhenry/http-converter/fetch';
import type { HttpRequest } from '@johnhenry/http-converter';

// All methods are fully typed
const parsed: HttpRequest = string.parseRequest('GET / HTTP/1.1\r\n\r\n');
```
