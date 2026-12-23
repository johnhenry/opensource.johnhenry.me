---
title: "Limitations"
description: "What signalle does not do, and the behaviour to work around: error handling, createEffect cleanup, DOM bindings, broadcast signals and types."
sidebar:
  order: 3
---

These apply to the current release.

## Errors are not isolated

A compute function or effect callback that throws during an update surfaces as
an unhandled rejection, not as an exception from the write. Node ends the
process on one by default. Other effects in the same update may not run. Catch
errors inside your own functions.

## Effects

- **A disposed `createEffect` can come back.** If a re-run is already
  scheduled when you call the cleanup function (or `scope.dispose()`), it
  still runs and subscribes again. Check a flag of your own at the top of
  the effect:

  ```javascript
  import { signal, createEffect } from '@johnhenry/signalle';

  const count = signal(0);
  let stopped = false;
  const stop = createEffect(() => {
    if (stopped) return; // reads nothing, so it subscribes to nothing
    console.log(count.value);
  });

  count.value = 1;
  stopped = true;
  stop();
  ```

- **Nesting does not work.** After an inner `createEffect` is created, later
  reads in the outer effect are not tracked.

## Computeds

- Computeds are eager: they recompute when a dependency changes, whether or
  not anything reads them.
- Dependencies are listed up front; reads inside `computeFn` are not tracked.
- Cycles are not supported. A propagation wave that meets one stops without an
  error.
- `scope.dispose()` does not dispose scoped computeds.

## DOM bindings

- `bind()` replaces the element's existing content with the new signal's empty
  value. Set the value after binding. Server-rendered text is not read back.
- With a boolean property such as `checked`, pass a `render` that returns a
  boolean.
- No binding function returns an unsubscribe.

## Streams

The `transform` of `toSSEResponse` and `toReadableStream` must return a single
line.

## Broadcast signals

A broadcast signal is not a `Signal`. `computed()` throws on it and
`createEffect()` does not track it. To derive from one, copy it into a plain
signal:

```javascript
import { signal, computed, effect } from '@johnhenry/signalle';
import { createBroadcastSignal } from '@johnhenry/signalle/broadcast';

const shared = createBroadcastSignal(1, 'limitations-example');
const local = signal(shared.value);
effect(shared, (v) => { local.value = v; });

const doubled = computed(local, (v) => v * 2);
console.log(doubled.value); // 2
shared.dispose();
```

## Types

The shipped declarations are stricter than the runtime in places:

- `bind`'s `property` option rejects `'value'` and `'checked'`.
- `bindClass` rejects a real element, because it asks for `classList.has`.
- `Signal` has no `version` or `dispose()`.
- `@johnhenry/signalle/broadcast` declares a `BroadcastSignal` class that is
  not exported at runtime. Use `createBroadcastSignal()`.

## Node version

The package declares Node 26 or newer in `engines`.
