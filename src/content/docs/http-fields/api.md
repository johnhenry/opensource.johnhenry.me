---
title: "API"
description: "parse, parseAuto, serialize, helper constructors, and RFC-strict error handling."
sidebar:
  order: 1
---

## `parse(fieldValue, fieldType)`

```javascript
import * as HTTPFields from "@johnhenry/http-fields";

HTTPFields.parse('a, (b c);q=0.5', "list");
HTTPFields.parse('cache=hit, ttl=545', "dictionary");
HTTPFields.parse(':SGVsbG8=:;label="greeting"', "item");
```

`fieldType` is one of `"list"`, `"dictionary"`, `"item"` — you must know which
top-level type a header is defined as (its RFC says). Use `parse` whenever you
know it, because the same bytes can be valid as more than one type.

Every member carries `{ value, parameters }`; inner lists nest an array in
`value`. See the [type table](/http-fields/#how-types-map-to-json) for how each
bare type is represented.

## `parseAuto(fieldValue)`

For a field whose type you do not know. It tries `dictionary`, then `item`, then
`list`, and returns the first that parses, with the type it chose:

```javascript
import { parseAuto } from "@johnhenry/http-fields";

parseAuto("max-age=3600, private").type; // "dictionary"
parseAuto("1, 2").type;                  // "list"
parseAuto('"hello"').type;               // "item"
```

The order has consequences. A bare token is a valid dictionary key, so
`parseAuto("gzip")` and `parseAuto("gzip, br")` both return a dictionary, and
`parseAuto("")` returns `{ value: {}, type: "dictionary" }`. If no type parses,
it throws.

## `serialize(jsonValue, fieldType)`

The inverse. Produces canonical wire form — parse → serialize → parse is
stable, and the serializer checks integer range, decimal range and token
grammar, so those throw rather than emitting invalid headers.

One gap in the current release: a plain String containing non-ASCII characters
is not rejected, although `parse` will not accept the result. Use
`displayString()` for Unicode text.

- Decimals are rounded to three fractional digits, half to even: `0.0025`
  becomes `0.002`.
- A parameter or dictionary member whose value is `true` is written as the key
  alone.
- A date is written from `seconds` when that is an integer, and from `value`
  otherwise. To change a parsed date, set `seconds` or delete it; assigning a
  new `value` alone has no effect.

## Helper constructors

For building values without hand-writing the wrappers:

```javascript
const { token, decimal, binary, date, displayString } = HTTPFields;

HTTPFields.serialize(
  [{ value: token("application/json"), parameters: { q: 0.9 } }],
  "list"
); // "application/json;q=0.9"

HTTPFields.serialize({ value: decimal(1) }, "item"); // "1.0" (a plain 1 is "1")
```

| Helper | Returns |
| --- | --- |
| `token(string)` | `{ type: "token", value }` |
| `decimal(number)` | `{ type: "decimal", value }` |
| `binary(base64)` | `{ type: "binary", value }` — takes base64, not raw text |
| `date(Date)` | `{ type: "date", value, seconds }` |
| `displayString(string)` | `{ type: "displaystring", value }` |

## TypeScript

The package ships type declarations for both entry points. In the current
release, type-checking the main entry's declarations needs `skipLibCheck: true`,
and they declare some names (type guards such as `isTokenValue`, and error
classes) that the module does not export, so import only the functions on this
page. The repo's
[`examples/07-typescript-usage.ts`](https://github.com/johnhenry/http-fields/blob/main/examples/07-typescript-usage.ts)
shows the types in use.

## Error handling

RFC 8941 §4.2 requires strict failure: one bad member fails the entire field.

```javascript
try {
  HTTPFields.parse("invalid[syntax", "list");
} catch (error) {
  // Correct recovery per spec: behave as if the header was not present.
}
```

Common causes: invalid token characters, unterminated quotes, numbers out of
range (integers beyond ±999,999,999,999,999; decimals past 12 integer / 3
fractional digits), bad base64, malformed inner lists or parameters.

The trap: **do not** "salvage" the parseable prefix of a bad field. Two
implementations that disagree about salvage behavior are a request-smuggling
vector — strictness here is a security property, not pedantry.
