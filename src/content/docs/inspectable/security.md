---
title: "Security model"
description: "What inspectable guarantees when previewing values from code you don't trust (text-only rendering, plain-data previews, own getters not invoked, limits on output) and what is still yours (Proxy traps run, handles keep values alive)."
sidebar:
  order: 4
---

inspectable sits on a boundary: it reads values produced by code you may not trust and draws them on a page you do.

## What inspectable guarantees

- **Rendering never interprets text as markup.** Every label, key, string, function source and error stack is set with
  `textContent`; nothing is assigned through `innerHTML` or an equivalent sink, and no URL from a preview is ever
  loaded. A preview built from hostile data renders as inert text (covered by the "hostile strings render as text"
  test).
- **Previews are plain data.** The output contains only strings, finite numbers, booleans, arrays and plain objects, so
  it is safe to `structuredClone`, `JSON.stringify` and `postMessage`.
- **Own getters are not invoked**, whatever the kind of value. On objects, arrays, errors and DOM elements they are
  reported as `getter` (example 02), and `toTable()` doesn't call them either. Dates, regexps, URLs, Maps, Sets, buffers,
  views and typed arrays are read with the members that their built-in classes had when inspectable was loaded, so
  neither an own getter nor an override in a subclass runs. Before 0.3.0 this did not hold for these types and for DOM
  elements.
- **A throwing value can't sink `serialize()`.** An exception while reading a value (a revoked Proxy, a throwing trap)
  becomes an `unreadable` node, and `toTable()` returns `undefined`.
- **Each text in a preview is cut to a limit.** `maxString`, `maxSource` and `maxBytes` cover strings, names, keys, error
  messages, function source and bytes. A cut text ends in `…`.

## What is still yours

- **Serializing can run the value's own code.** Treat every call to `serialize()`, `expand()` or `toTable()` that way:
  - Proxy traps (`ownKeys`, `getOwnPropertyDescriptor`, `getPrototypeOf`, `has`, `get`) run when a Proxy is previewed.
  - Inherited getters run where a class defines them for `constructor`, `Symbol.toStringTag`, an error's `name`,
    `message`, `cause`, `errors` or `stack`, an element's `id`, `className`, `outerHTML` and the like, or a column that
    `toTable()` shows.
  - `Function.prototype.toString` runs on functions.
  - `promiseState()` awaits its argument, which reads its `constructor` and `then`.

  Serialize inside the realm that already runs the untrusted code (the Worker or iframe), never by pulling the value into
  your page first.
- **Output size is not capped as a whole.** `depth`, `maxEntries`, `maxString`, `maxSource` and `maxBytes` limit
  each level and each text, and the total grows with the number of values shown. Check the
  size yourself before storing or forwarding previews of untrusted values.
- **Handles keep values alive** until `release()`. A long-lived inspector that never releases is a memory leak by
  design; scope handles per cell or per result.
- **`text` is a description, not a parser-grade representation.** Don't `eval` or re-parse it.

## What that means in practice

- **The boundary is the realm, not inspectable.** inspectable doesn't sandbox anything. Put the untrusted code and the
  serializer in a Worker or a sandboxed iframe (for example with [andbox](/andbox/)), and let only previews cross. The
  page renders them with [`<value-inspector>`](/inspectable/value-inspector/), which can't be made to run anything.
- **Limits on output are not limits on time.** The limits trim what is returned, not how long a hostile Proxy trap takes to
  run. A trap that loops forever hangs the realm doing the serializing, which is one more reason that realm should be one
  you can terminate.
- **A preview can still lie.** It shows what the value reported about itself: a Proxy can present any keys it likes, and
  `name` comes from the value's own constructor. Treat what it says as untrusted text, which is exactly how it is
  rendered.
