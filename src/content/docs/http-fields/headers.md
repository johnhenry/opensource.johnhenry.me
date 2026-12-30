---
title: "Header helpers"
description: "Typed parsers for real headers built on Structured Fields: Priority, Cache-Status, Accept-CH, Sec-CH-UA, No-Vary-Search."
sidebar:
  order: 2
---

The core module parses the *generic* RFC 8941/9651 grammar. The
`@johnhenry/http-fields/headers` subpath maps that generic result into named,
typed fields for real headers built on Structured Field Values. All five headers
have parsers; Priority and Cache-Status also have serializers:

```javascript
import {
  parsePriority,       // RFC 9218:  "u=2, i" → { urgency: 2, incremental: true }
  serializePriority,
  parseCacheStatus,    // RFC 9211:  'CDN; hit; ttl=545' → [{ cache, hit, ttl, … }]
  serializeCacheStatus,
  parseAcceptCH,       // RFC 8942:  "Sec-CH-UA-Platform, Device-Memory" → [names]
  parseSecCHUA,        // UA Client Hints: '"Chromium";v="112"' → [{ brand, version }]
  parseNoVarySearch,   // HTML spec: 'params, except=("q")' → { keyOrder, params, except }
} from "@johnhenry/http-fields/headers";
```

```javascript
parseCacheStatus('OriginCache; fwd=stale; fwd-status=304, CDN; hit; ttl=545');
// → [
//     { cache: "OriginCache", hit: false, stored: false, collapsed: false,
//       fwd: "stale", fwdStatus: 304 },
//     { cache: "CDN", hit: true, stored: false, collapsed: false, ttl: 545 },
//   ]
```

## Shapes

| Parser | Returns |
| --- | --- |
| `parsePriority` | `{ urgency, incremental }` — always both, defaults `3` and `false` |
| `parseCacheStatus` | array of `{ cache, hit, stored, collapsed }`, plus `fwd`, `fwdStatus`, `ttl`, `key`, `detail` when present |
| `parseAcceptCH` | array of header names |
| `parseSecCHUA` | array of `{ brand, version? }` |
| `parseNoVarySearch` | `{ keyOrder, params, except }` — `params` is `true`, `false` or an array of names |

## Serializing

```javascript
serializePriority({ urgency: 1, incremental: true }); // "u=1, i"
serializePriority({ urgency: 3 });                    // "" — defaults are omitted
serializePriority({});                                // ""

serializeCacheStatus([
  { cache: "ExampleCache", hit: true, ttl: 376 },
  { cache: "a b", detail: "MEMORY" },
]); // 'ExampleCache;hit;ttl=376, "a b";detail=MEMORY'
```

`serializePriority` throws if `urgency` is not an integer from 0 to 7 or
`incremental` is not a boolean. `serializeCacheStatus` takes the same entry
shape `parseCacheStatus` returns, with every field but `cache` optional. It
writes `cache` and `detail` as a Token when the text fits the Token grammar and
as a quoted String otherwise, and leaves out flags that are `false`. It throws for
non-ASCII text, for a `ttl` or `fwdStatus` that is not an integer, and for a
`detail` that is not a string.

## The two-tier error model

This is the part worth internalizing, because the two tiers behave
differently on purpose:

- **Syntactically invalid Structured Field Values throw** — same strict
  behavior as the core `parse()`. A malformed `Priority` header is an error.
- **Valid grammar with the wrong meaning depends on the helper.** A `Priority`
  urgency of `9` (outside the defined 0–7 range) doesn't throw — it is ignored
  and you get the default `3`, as RFC 9218 asks. A member of the wrong kind can
  throw instead: `parseAcceptCH` rejects anything but Tokens,
  `parseCacheStatus('1')` rejects a numeric cache name, and
  `parseNoVarySearch('params=foo')` rejects `params` that is neither a Boolean
  nor an inner list.

So wrap these calls in `try`/`catch`, and remember that "it didn't throw" does
not mean "the sender's value survived". If you need to see what was sent, parse
with the core module and inspect the raw result.
