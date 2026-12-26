---
title: "Limitations and traps"
description: "What dataflow leaves to you: it doesn't store values (but keeps what run returns), cancellation is cooperative, equality and partial-run planning are yours, queues are bounded, linear scans, one process, and listeners that must not throw."
sidebar:
  order: 6
---

Traps first: the behavior you won't guess from the type signatures. Each was checked against the published package.

## It doesn't store values

That is deliberate, but it has two consequences.

- **Deciding that a value didn't change is yours.** A settled run queues every autorun dependent, even when it produced
  the same value as last time, unless `run` returns
  [`UNCHANGED`](/dataflow/states-and-guarantees/#equality-cut-off). Compare the values in your `run`; the scheduler only
  acts on the answer.
- **What `run` returns is kept.** It becomes `state.result` and stays referenced until the next run of that node, an
  error, or `reset()`. Returning the value itself defeats the point when the value is large or must stay in another
  realm: return a preview or a token instead.

## Cancellation is cooperative

A superseded run's result is dropped and its signal aborts, but the scheduler can't stop code that ignores the signal.
The signal aborts when the run is superseded, when the node is deleted, when it becomes `waiting`, when it lands on a
cycle, and on `reset()`. Check `signal.aborted` before every side effect, and pass `signal` on to anything that accepts
one (`fetch`, for example).

If you need a hard kill, run in something you can terminate (a Worker), terminate it, and call `reset()` after
restarting it. With [andbox](/andbox/), a timeout that hard-kills the Worker takes every value with it; `reset()` then
`runAll()` recomputes them.

## Listeners run inside the scheduler

`onChange` and `subscribe` listeners are called synchronously, from inside `set()`, `run()` and every settlement, so keep
them cheap (schedule rendering rather than doing it inline). One that throws is reported through `reportError` (in a
browser, the console's uncaught-error path), like an `EventTarget` listener: the other listeners still run and scheduling
carries on.

Node has no `reportError`, so there the error goes to `console.error`, and `uncaughtException` handlers don't see it. If a
failing listener should end the process, catch the error in the listener and exit there. (Before `0.0.5` it was an
uncaught exception.)

## Partial runs are planned by you

`follow: false` holds dependents; which nodes a "run up to here" should include (stale upstream, never-run inputs) is your
choice, made from `deps`, `get` and `order`.

## Live producers must cooperate

A producer that yields forever without awaiting anything that takes a turn of the event loop (a timer, I/O) starves it, as
any endless async loop does. `return()` reaches an async generator only at a `yield`, so a long wait should follow
`ctx.signal`. See [Live nodes](/dataflow/live/#ending-a-live-run).

## Queues hold triggers, not values

A queued run reads its inputs as they are when it starts; use `ctx.trigger.result` for the value of its event. Past
`queueLimit` the oldest triggers are dropped (counted, not kept). A run interrupted by a failing input runs again for the
same trigger, so a handler with side effects should tolerate a retry. `queue` and `resume` can't be combined.

## No first-to-finish race

Glitch-freedom means a node with skip-consuming inputs runs once all of them settled, never on the first one. Make
branches mutually exclusive and coalesce them instead; see [Skipping](/dataflow/skipping/#patterns).

## Scans are linear

Finding dependents walks every node; that is fine for hundreds or a few thousand nodes (a notebook, a spreadsheet tab),
not for a million-cell sheet.

## One process

The graph is in-memory and not shared across tabs or machines.

## Smaller traps

- **A queued node keeps its previous status** until it starts `running`; there is no "queued" state. See
  [States](/dataflow/states-and-guarantees/#states).
- **`set()` on an existing node doesn't rerun it**, even when its `deps` changed. Call `invalidate(id)`.
- **`idle()` resolves while paused**, even with work queued, and it doesn't wait for a live stream that has settled once.
- **A manual node can run by itself** after an input fails and then recovers. See
  [Guarantees](/dataflow/states-and-guarantees/#guarantees).
- **A skip doesn't clear your stored value.** The scheduler never had it: drop it yourself when `run` returns a skip or
  `onChange` reports `skipped`.
- **`SKIP` can't cross `postMessage`.** It's a symbol; a Worker returns its own marker and `run` maps it to `SKIP`.
- **Unknown ids are ignored silently** by `run`, `invalidate` and `delete`; `get` returns `undefined`.
- **Run order within one flush follows queue order** among nodes whose inputs are ready; only upstream/downstream order
  is guaranteed. Use `order()` if you need a deterministic topological order for something else.
