---
title: "Timing"
description: "When subscribers, computeds and effects run: synchronous notification, propagation waves, batching, createEffect's scheduled re-runs and errors."
sidebar:
  order: 2
---

Some notifications happen inside the write and some happen later. This page
says which.

## Writes to a signal

- If **no computed depends** on the signal, subscribers run **synchronously**,
  inside the `.value = ...` write.
- If **a computed depends** on it, the write starts a propagation wave. The
  computeds recompute first, then the subscribers of every changed node run,
  including the written signal's own. Those subscribers run **later**, not
  inside the write, even when every compute function is synchronous.

```javascript
import { signal, computed, effect } from '@johnhenry/signalle';

const plain = signal(0);
const seen = [];
effect(plain, (v) => seen.push(v));
plain.value = 1;
console.log(seen); // [0, 1]

const source = signal(0);
const doubled = computed(source, (v) => v * 2);
const later = [];
effect(source, (v) => later.push(v));
source.value = 1;
console.log(later); // [0]
await new Promise((resolve) => setTimeout(resolve, 0));
console.log(later, doubled.value); // [0, 1] 2
```

A subscriber receives the value current **when it runs**. Several quick writes
to a signal with computed dependents may each be reported with the final
value.

Do not read a computed on the line after a write and expect the new result.
Some computeds in a chain may be updated by then and others not. Read it in
an effect.

## Computeds

A synchronous `computeFn` runs once inside `computed()`. An async one leaves
`.value` as `undefined` until it settles; await `computed.ready` for the first
value. A computed that recomputes to an `Object.is`-equal value notifies
nothing.

## `createEffect`

The first run is synchronous. Later runs are scheduled with `setTimeout(0)`,
so several changes made before then produce one run. An effect created inside
another is stopped before the outer one runs again; see
[Nested effects](/signalle/api/#nested-effects).

## Errors

A compute function or effect that throws does not stop the others: the rest of
the wave completes, and a failed computed keeps its last value. The error comes
afterwards. `await batch(...)` rejects with it (with an `AggregateError` if
several functions threw). After a plain write it is an unhandled rejection,
which ends a Node process by default, so catch errors inside functions that can
fail.

This includes the re-runs of `createEffect`. After plain writes, each failed
re-run gives one unhandled rejection, however many writes led to it.

Three errors do not reach a batch:

- An error in the **first run** of a `createEffect` is thrown by `createEffect`
  itself.
- An error **after an `await`** in an async `createEffect` function is always an
  unhandled rejection.
- An error that follows from a **write inside an effect** belongs to that write.

## `batch`

Inside `batch(fn)`, writes are queued and flushed as one propagation wave when
the outermost batch ends. A computed with several changed dependencies
recomputes once.

`await batch(...)` resolves when the subscribers and effects that the writes
trigger have run. This includes the re-runs of `createEffect`, so an awaited
batch that one reacts to costs a turn of the timer, a little over a millisecond:
500 of them in a row take about 0.7 s. Put writes that belong together into one
batch.

With mocked timers, such a batch does not resolve until the clock moves. Move the
clock before you await it.

```javascript
import { signal, computed, effect, batch } from '@johnhenry/signalle';

const a = signal(1);
const b = signal(2);
const sum = computed([a, b], (x, y) => x + y);
effect(sum, (v) => console.log('sum', v)); // sum 3

await batch(() => {
  a.value = 10;
  b.value = 20;
}); // sum 30
```

For how the async iterable adapters see these notifications, see
[Async iterables](/signalle/api/#async-iterables).
