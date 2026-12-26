---
title: "Limitations"
description: "What signalle does not do, and the behaviour to work around: error handling, nested effects, DOM bindings, broadcast signals and types."
sidebar:
  order: 3
---

These apply to the current release.

## Errors

A compute function or effect that throws during an update surfaces as an
unhandled rejection, not as an exception from the write. Node ends the process
on one by default. Catch errors inside your own functions, or make the write in
`await batch(...)`, which rejects with the error. See
[Timing](/signalle/timing/#errors).

This does not cover `createEffect`: its re-runs happen later, from a timer, so
`batch` does not see the error. It is an uncaught exception, which also ends a
Node process. Catch errors inside the function.

## Effects

- **An effect created inside another ends with it**, also when it is created
  indirectly, for example in an event listener that the outer effect triggers.
  See [Nested effects](/signalle/api/#nested-effects).
- `effect(signal, fn)` and the DOM bindings are plain subscriptions. An outer
  effect does not stop them.
- Scopes are independent: an effect of one scope is not stopped by an effect of
  another, nor by a top-level one.

## Computeds

- Computeds are eager: they recompute when a dependency changes, whether or
  not anything reads them.
- Dependencies are listed up front; reads inside `computeFn` are not tracked.
- Cycles are not supported. A propagation wave that meets one stops without an
  error.
- `scope.dispose()` does not dispose scoped computeds.

## DOM bindings

- `bind()` does not read the element. Its signal is `undefined` until you set it,
  also when the element already has text from the server.
- No binding function returns an unsubscribe.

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

The declarations need TypeScript 5.2 or later. `BroadcastSignal` is a type only;
create one with `createBroadcastSignal()`.

## Node version

The package declares Node 26 or newer in `engines`.
