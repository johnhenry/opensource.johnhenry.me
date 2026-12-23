---
title: "API"
description: "parse, count, choose, compile and range: signatures, options, return values and TypeScript types for @johnhenry/spintax."
sidebar:
  order: 2
---

```javascript
import parse, { count, choose, compile, range } from "@johnhenry/spintax";
// `parse` is also a named export
```

| Function | Returns |
| --- | --- |
| `parse(template, options?)` | a lazy iterable of strings |
| `count(template, options?)` | the number of combinations |
| `choose(template, options?)` | a picker, `(...indices) => string` |
| ``compile`…${expr}…` `` | a lazy iterable of strings |
| `range(start, end, step?, includeEnd?)` | a range to interpolate into `compile` |

`parse`, `count` and `choose` read the [template syntax](/spintax/syntax/).

## Options

`parse`, `count` and `choose` take the same optional object:

| Option | Default |
| --- | --- |
| `patternStart` | `"{"` |
| `patternEnd` | `"}"` |
| `separatorRange` | `","` |
| `separatorChoices` | `"\|"` |
| `backReferenceMarker` | `"$"` |

See [custom delimiters](/spintax/syntax/#custom-delimiters-the-only-escape-hatch)
for which values work.

## `parse`

```javascript
const variants = parse("{a|b}{1,2}");
[...variants]; // ["a1", "a2", "b1", "b2"]
[...variants]; // the same again: each loop starts over
```

The result is an iterable, not an iterator: it has no `next()` method. To pull
one value at a time, ask it for an iterator.

```javascript
const it = parse("{a|b}")[Symbol.iterator]();
it.next(); // { value: "a", done: false }
```

## `count`

```javascript
count("/api/v{1,3}/{users|items}/{1,100}"); // 600
```

`count` multiplies the sizes of the patterns without building any strings. With
[decimal steps](/spintax/syntax/#decimal-steps-inherit-floating-point-drift) it
can differ from the number of strings `parse` yields.

## `choose`

```javascript
const pick = choose("Count: {1,5} {A|B|C}");
pick(1, 2); // "Count: 2 C"
pick(1);    // "Count: 2 " followed by a random letter
pick();     // random in both places
```

One 0-based index per pattern that is not a back reference, left to right. An
index out of range is not rejected: it puts `undefined` in the string.

`choose` holds every value of every range in memory, so keep ranges modest.

## `compile`

`compile` is a template tag. Each interpolated value is one position of the
cross product: an array supplies its items, a `range()` supplies its numbers,
and anything else is a single fixed value. The rightmost position varies
fastest, as with `parse`.

```javascript
[...compile`${range(1, 3)}-${["a", "b"]} ${7}`];
// ["1-a 7", "1-b 7", "2-a 7", "2-b 7", "3-a 7", "3-b 7"]
```

Braces in the literal text are ordinary characters here, so `compile` is also a
way to write JSON-shaped output without changing delimiters:

```javascript
[...compile`{"size": "${["small", "large"]}"}`];
// ['{"size": "small"}', '{"size": "large"}']
```

## `range`

`range(start, end, step = 1, includeEnd = true)`

```javascript
[...compile`${range(7, 30, 7)}`];        // ["7", "14", "21", "28", "30"]
[...compile`${range(7, 30, 7, false)}`]; // ["7", "14", "21", "28"]
```

With `includeEnd` left on, the end is appended when the step would skip it. See
[ranges](/spintax/syntax/#ranges) for decimal, descending and zero steps.

## TypeScript

The package ships its own types. Besides the five functions it exports
`ChoiceValue` (`string | number`), `CartesianGenerator<T>` (what `range`
returns: an object with `values()`) and `ChooseResult`
(`(...indices: number[]) => string`).

```ts
import { choose, type ChooseResult } from "@johnhenry/spintax";

const pick: ChooseResult = choose("{a|b}");
```

In 0.0.1 the types are narrower or wider than the code in places: `parse` and
`compile` are typed `IterableIterator<string>` although they have no `next()`;
`range()` is not typed as iterable, so spread it through `compile` as above; and
`compile` is not typed to accept a plain string value, although it works.
