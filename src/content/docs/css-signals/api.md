---
title: "API"
description: "The css-signals API: createSignals() options, instance methods, the source contract, the CSS generation functions, package entry points and the build-css script."
sidebar:
  order: 5
---

Each source and its options are in [Sources](/css-signals/sources/). This page covers everything else.

## createSignals(options)

```js
import { createSignals } from "@johnhenry/css-signals";

const signals = createSignals({ prefix: "app", target: document.querySelector("#panel") });
```

| Option | Default | What it does |
|---|---|---|
| `prefix` | `"sig"` | Names are `--{prefix}-{key}`; `""` gives `--{key}`. Anything that is not `""` or `[A-Za-z_][A-Za-z0-9_-]*` throws a `TypeError`. |
| `target` | `document.documentElement` | The element the values are written on. It does not change [what sources listen to](/css-signals/sources/#input-and-cycle). |
| `window` | `globalThis` | Another window: an iframe's, or jsdom's. With no `target` and a window that has no document, it throws. |
| `register` | `true` | `false` skips `CSS.registerProperty`; values are then written untyped. |
| `signal` | none | An `AbortSignal`; aborting it disposes the instance. |

## The instance

| Member | What it does |
|---|---|
| `use(...sources)` | Starts each source and returns the instance, so it chains. Throws after `dispose()`. |
| `set(key, value)` | Queues a write of an unprefixed key for the next animation frame. Booleans become 1/0, `NaN` and `Infinity` are ignored, unchanged values are skipped. A key outside `[A-Za-z0-9_-]+` throws. Does nothing after `dispose()`. |
| `define(key, definition)` | Registers one property: `{ syntax, initialValue, inherits }`, with `syntax` defaulting to `"*"` and `inherits` to `true`. |
| `name(key)` | The full property name: `signals.name("pointer-x")` is `"--app-pointer-x"`. |
| `flush()` | Writes queued values now instead of on the next frame. |
| `dispose()` | Aborts listeners, runs source cleanups, removes the values it wrote. Safe to call twice. |
| `prefix`, `target` | What the instance was created with. |
| `[Symbol.dispose]` | `dispose`, where the runtime has `Symbol.dispose`. |

You can publish your own values without writing a source:

```js
signals.define("theme-hue", { syntax: "<number>", initialValue: 200 });
signals.set("theme-hue", 320);
```

Where `using` is supported, the instance is disposed at the end of the block:

```js
import { createSignals, pointer } from "@johnhenry/css-signals";

{
  using scoped = createSignals().use(pointer());
}
```

Registering a property is permanent for the document. `dispose()` removes values, not registrations.

In TypeScript, the published types refer to `Symbol.dispose`. With `skipLibCheck` off, add `"esnext.disposable"` to `compilerOptions.lib`.

## Writing a source

```ts
interface Source {
  name: string;
  properties?: Record<string, { syntax?: string; initialValue?: string | number; inherits?: boolean }>;
  css?(prefix: string): string;                  // static CSS, used by sourcesCss()
  start(context): void | (() => void);           // may return a cleanup function
}
```

`properties` are registered before `start()` runs. A returned function is called by `dispose()`, after `signal` has aborted.

| Context field | What it is |
|---|---|
| `set`, `define`, `name` | As on the instance. |
| `signal` | Aborted on `dispose()`. Pass it to `addEventListener`. |
| `target`, `isRoot` | The target element, and whether it is the document root. |
| `window`, `document` | From the `window` option. Use these, not the globals. |
| `prefix` | The instance's prefix. |
| `adoptCss(css)` | Adds a stylesheet and returns a function that removes it. |

`adoptCss` sheets are **not** removed by `dispose()` on their own. Return the remover as the cleanup:

```js
const banner = () => ({
  name: "banner",
  start({ adoptCss, name }) {
    return adoptCss(`#banner { opacity: var(${name("banner-opacity")}, 1); }`);
  },
});
```

## CSS generation

All are exported from `@johnhenry/css-signals` and return strings unless noted. None needs a DOM.

| Function | Returns |
|---|---|
| `sourcesCss(prefix, sources)` | `@property` rules for the sources' declared properties, followed by each source's `css(prefix)`. |
| `functionsCss(prefix)` | The `@function` helpers `--{prefix}-progress()`, `-lerp()` and `-map()`. |
| `nativeScrollCss(prefix)` | The scroll-timeline CSS. Takes one prefix or an array of them. |
| `propertyRule(prefix, key, definition)` | One `@property` rule. |
| `propertyName(prefix, key)` | `--{prefix}-{key}`. |
| `number(initialValue = 0)` | A `<number>` property definition object. |
| `progress(position, max)` | A number: `position / max` clamped to 0–1, and 0 when `max` is 0 or less. |
| `cssString(value)` | The value quoted and escaped as a CSS string. |

```js
import { sourcesCss, pointer, viewport } from "@johnhenry/css-signals";

const css = sourcesCss("app", [pointer(), viewport()]);
```

## Entry points

| Import | Contains |
|---|---|
| `@johnhenry/css-signals` | Everything on this page and every source. |
| `@johnhenry/css-signals/sources` | The source factories and `microphoneAnalyser`, `cssString`, `nativeScrollCss`, `progress`. |
| `@johnhenry/css-signals/css` | `sourcesCss`, `functionsCss`, `propertyRule`, `nativeScrollCss`. |
| `@johnhenry/css-signals/signals.css` | Static CSS for the `sig` prefix. |
| `@johnhenry/css-signals/utils.css` | The `@function` helpers for the `sig` prefix. |

The type declarations for `/sources` and `/css` currently list the whole root API, so TypeScript accepts imports from them that are `undefined` at runtime. Import from the root if unsure.

## build-css

```sh
node node_modules/@johnhenry/css-signals/scripts/build-css.mjs [flags]
```

| Flag | Default | |
|---|---|---|
| `--prefix` | `sig` | `""` for unprefixed names. |
| `--out` | `css/signals.css` | The `@property` rules and scroll CSS. |
| `--utils-out` | `css/utils.css` | The `@function` helpers. Relative to the current directory, whatever `--out` is. |
| `--raw` | off | Adds the raw scroll pixel properties. |

The package installs no command of this name, and the script has no `--help`.
