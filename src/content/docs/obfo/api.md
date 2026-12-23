---
title: "API reference"
description: "Every export of @johnhenry/obfo: obfo, defaultParse, fill, observe and formFromObject, their options and return values, and the TypeScript types."
sidebar:
  order: 6
---

`@johnhenry/obfo` has one entry point and no dependencies.

```js
import obfo, { obfo as read, defaultParse, fill, observe, formFromObject } from "@johnhenry/obfo";
```

`obfo` is both the default export and a named one.

## `obfo(element, options?)`

Returns the value of `element`: an object or array for a container, the input's value for a single input, `null` for an
element with no container, and `undefined` for a button. See [Reading a form](/obfo/reading/).

| Option | Type | Default |
| --- | --- | --- |
| `cast` | `Cast` | none |
| `container` | `"{}"` or `"[]"` | none |
| `submit` | `Element`, `null` or `false` | none |
| `parse` | `(element, cast) => unknown` | `defaultParse` |

## `defaultParse(element, cast = "string")`

Reads one input or `data-obfo-value` element with a cast and returns the value. `cast` is one of the
[cast names](/obfo/reading/#casts-data-obfo-cast); any other string, or `null`, reads the plain value.

## `fill(element, value, options?)`

Writes `value` into `element` and returns `element`. Takes `obfo`'s options and `dispatch` (default `false`), which
fires `input` and `change` on the elements it writes. See [Writing a form](/obfo/fill/).

## `observe(element, callback, options?)`

Calls `callback(value, event)` after each `input`, `change` or `reset` event the element sees, and returns a function
that unsubscribes. Takes `obfo`'s options and:

| Option | Type | Default |
| --- | --- | --- |
| `debounce` | `number` (milliseconds) | `0` |
| `immediate` | `boolean` | `false` |
| `signal` | `AbortSignal` | none |
| `onError` | `(error: unknown) => void` | none |

See [Live values](/obfo/observe/).

## `formFromObject(value, options?)`

Returns a new `<form>` for a plain object or an array of JSON values; throws a `TypeError` for anything else. The one
option is `document` (default: the global `document`). See [Generating a form](/obfo/form-from-object/).

## Attributes

| Attribute | Value |
| --- | --- |
| `data-obfo-container` | `{}` or `[]`: the element is an object or an array. |
| `data-obfo-name` | The key inside a `{}` container, when the element has no `name`. |
| `data-obfo-value` | The element's text is a value. |
| `data-obfo-cast` | How the value is read: a [cast name](/obfo/reading/#casts-data-obfo-cast). |

## TypeScript

The package ships its own types. `obfo` and `observe` take the result type as a type argument:

```ts
import obfo, { observe, type ObfoOptions } from "@johnhenry/obfo";

interface Profile {
  name: string;
  age: number | null;
}

declare const form: HTMLFormElement;
const options: ObfoOptions = { cast: "auto" };

const profile = obfo<Profile>(form, options);
const stop = observe<Profile>(form, (value) => console.log(value.name), options);
```

The type argument is not checked against the markup: it says what you expect the form to hold. Without one the result
is `any`.

| Type | Is |
| --- | --- |
| `Cast` | The cast names, including `""`. |
| `Parse` | The signature of the `parse` option. |
| `ObfoOptions` | `obfo`'s options. |
| `FillOptions` | `ObfoOptions` and `dispatch`. |
| `ObserveOptions` | `ObfoOptions` and `debounce`, `immediate`, `signal`, `onError`. |
| `FormFromObjectOptions` | `{ document? }`. |
| `JsonValue` | A JSON value `formFromObject` accepts. |
