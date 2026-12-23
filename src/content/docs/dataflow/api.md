---
title: "API"
description: "createDataflow({ run, onChange, schedule }), the run context, every graph method (set, delete, run, invalidate, runAll, reset, pause/resume, the read methods, subscribe, idle), the exports and the TypeScript types."
sidebar:
  order: 5
---

`createDataflow` (also the default export) and the marker values a `run` can return. TypeScript declarations ship in
`src/index.d.ts`.

```js
import {
  createDataflow,
  SKIP, skip, isSkip,
  UNCHANGED, unchanged, isUnchanged,
  LIVE, live, isLive,
} from "@johnhenry/dataflow";
```

## `createDataflow({ run, onChange?, schedule? })`

- `run(id, ctx)`: compute one node; may return a value or a promise. A synchronous throw is reported the same way as
  a rejection (the node goes to `error`). Return `SKIP` or `skip(reason)` to skip the node
  ([Skipping](/dataflow/skipping/)), `UNCHANGED` or `unchanged(result)` when the value equals the previous one
  ([Equality cut-off](/dataflow/states-and-guarantees/#equality-cut-off)), and `live(iterable)` to settle more than once
  ([Live nodes](/dataflow/live/)). `ctx` is described [below](#the-run-context).
- `onChange(id, state)`: called on every state change (also see `subscribe`).
- `schedule(fn)`: how flushes are deferred; default `queueMicrotask`.

`run` is required: `createDataflow` throws a `TypeError` without it.

Returns a graph object; mutating methods return it, so calls chain.

## The run context

| Field | What it is |
| --- | --- |
| `runId` | Identifies this run; a newer run supersedes it. |
| `signal` | An `AbortSignal` that aborts when the run is superseded, the node waits or is deleted, or the graph is reset. |
| `deps` | The inputs when the run started: `deps`, then the sampled ids. |
| `skipped` | The inputs that were skipped. Only non-empty for a node with `consumesSkip`. |
| `sampled` | The [sampled](/dataflow/events/#sample-inputs-that-are-read-but-dont-trigger) inputs; `[]` for other nodes. |
| `trigger` | Only on a [`queue`](/dataflow/events/#queue-true-one-run-per-trigger) node: what this run is for. |
| `emit(result)`, `close()` | Settle now without ending the run, and end a [live run](/dataflow/live/). |
| `changes`, `onChange(fn)` | Change notices for a live [`resume`](/dataflow/live/#resume-instead-of-restart) node. |

## Methods

| Method | Does |
| --- | --- |
| `set(id, { deps = [], sample = [], autorun = true, consumesSkip = false, resume = false, queue = false, queueLimit = 1000 })` | Add a node, or replace its inputs and options. `consumesSkip` is `true` or the input ids it consumes skips from. Never runs anything by itself. |
| `delete(id)` | Remove a node; its dependents start waiting. |
| `run(id, { follow = true, replace = false })` | Run now, whatever the autorun flag. Autorun dependents follow; `follow: false` holds them (flagged `stale`, not run). A `queue` node queues the run; `replace: true` clears its queue and supersedes its run in flight. |
| `invalidate(id)` | The definition changed: autorun nodes rerun, manual nodes become `stale`. |
| `runAll({ all = true, ids, follow = true })` | Queue nodes in dependency order; `all: false` skips manual nodes; `follow: false` holds dependents outside the set. |
| `reset()` | Forget every result, abort in-flight runs, close live ones and clear every queue (for example after the place your values live was restarted). |
| `pause()` / `resume()` / `paused` | Hold new runs and live pulls; running ones still settle (and emit). |
| `get(id)`, `has(id)`, `deps(id)`, `samples(id)`, `autorun(id)`, `consumesSkip(id)`, `resumes(id)`, `queues(id)`, `queueLimit(id)`, `dependents(id)`, `ids()` | Read the graph. |
| `order(ids?)` | Topological order, dependencies first; nodes on a cycle are omitted. |
| `subscribe(fn)` | Listen to every change; returns an unsubscribe function. |
| `idle()` | Resolves once nothing is queued or running (or the graph is paused). |

## Details per method

**`set(id, options)`**. `id` must be a non-empty string and `sample` an array, and `queue` can't be combined with
`resume` (each a `TypeError`). `queueLimit` must be a positive integer or `Infinity` (a `RangeError`). Pass `deps` as an
array: it is not checked, and a string is read as one id per character. Duplicate ids are dropped, and an id in both
`deps` and `sample` triggers. Adding a node emits its `idle` state. Replacing an existing node's options does **not**
rerun it, mark it stale, or wake anything: call `invalidate(id)` or `run(id)` afterwards. The one exception is switching
`queue` off with triggers waiting, which queues one ordinary run. Every `set` rechecks cycles, so an edge that closes a
cycle sends every node on it to `error` with `cycle: true` immediately. `deps` may name ids that don't exist yet; such a
node waits when asked to run.

**`delete(id)`**. Aborts the node's in-flight run, removes it, and marks its dependents (and everything downstream of
them) `waiting`, except nodes that have never run and were never queued, which stay `idle`. Deleting an unknown id is a
no-op.

**`run(id)` and `invalidate(id)`**. Both queue rather than run; the flush happens on the next `schedule` tick. Unknown
ids are ignored silently, as is `invalidate` on a node that sits on a cycle.

**`runAll({ all, ids, follow })`**. `ids` restricts the set; dependencies of those ids are visited for ordering but only
the listed ids are queued. `follow: false` is a [held run](/dataflow/states-and-guarantees/#held-runs).

**`reset()`**. Every node not on a cycle goes back to `idle` with `result`, `error`, `skip`, `stale`, `unchanged` and
`live` cleared; in-flight runs are aborted, live iterables closed, queues emptied and `dropped` zeroed. Nodes on a cycle stay in `error`. Nothing is rerun: follow with `runAll()`.

**`pause()` / `resume()`**. While paused nothing new starts and no live iterable is pulled; runs already in flight still
settle (and emit), and the dependents they queue wait for `resume()`, which flushes everything queued meanwhile.

**`get(id)`**. A copy of the node's state, or `undefined` for an unknown id. `deps(id)` returns a copy of the list.
`autorun(id)`, `consumesSkip(id)`, `resumes(id)`, `samples(id)`, `queues(id)` and `queueLimit(id)` are `undefined` for
an unknown id. `dependents(id)` lists the nodes `id` triggers directly, not the ones that only sample it.

**`subscribe(fn)`**. `fn(id, state)` is called for every state change of every node. The returned function removes the
listener (it returns `true` the first time, `false` after). Listeners run synchronously; an exception from one is
reported through `reportError` and doesn't affect other listeners or scheduling (without `reportError`, as in Node, it
is thrown from a microtask and is an uncaught exception). See
[Limitations and traps](/dataflow/limitations/#listeners-run-inside-the-scheduler).

**`idle()`**. Polls on `setTimeout(0)` turns until nothing is queued and no node is `running`. A live node that has
settled once is not `running`, so `idle()` does not wait for an open stream. It also resolves whenever
the graph is paused, with work still queued, so `await flow.idle()` after `pause()` does not mean "settled".

## `SKIP`, `skip(reason?)`, `isSkip(value)`

- `SKIP`: return it from `run` to skip the node. It is `Symbol.for("@johnhenry/dataflow.skip")`, so two copies of the
  package agree; it can't cross `postMessage`, so a Worker returns its own marker and your `run` maps it to `SKIP`.
- `skip(reason)`: a frozen skip that carries `reason` to `state.skip.reason` of the node and everything it spreads to.
- `isSkip(value)`: `true` for both.

How skips spread, and the coalesce and if/else patterns, are in [Skipping](/dataflow/skipping/).

## `UNCHANGED`, `unchanged(result?)`, `isUnchanged(value)`

- `UNCHANGED`: return it from `run` when the new value equals the previous one. It is
  `Symbol.for("@johnhenry/dataflow.unchanged")`, and like `SKIP` can't cross `postMessage`.
- `unchanged(result)`: the same, and `result` replaces `state.result`.
- `isUnchanged(value)`: `true` for both.

See [Equality cut-off](/dataflow/states-and-guarantees/#equality-cut-off).

## `live(iterable)`, `isLive(value)`, `LIVE`

- `live(iterable)`: return it from `run` to make the run live. It throws a `TypeError` for anything that isn't an async
  iterable.
- `isLive(value)`: `true` for what `live` returns.
- `LIVE`: `Symbol.for("@johnhenry/dataflow.live")`.

See [Live nodes](/dataflow/live/).

## TypeScript

`createDataflow<R>()` types `state.result` and `ctx.trigger.result`; `R` defaults to `unknown`. The exported types are:

- The graph: `Dataflow<R>`, `DataflowOptions<R>`, `NodeOptions`, `RunOptions`, `RunNodeOptions`, `RunAllOptions`.
- State and runs: `NodeState<R>`, `Status`, `RunContext<R>`, `RunResult<R>`, `Trigger<R>`, `ChangeNotice`.
- Markers: `Skip`, `SkipWithReason`, `SkipInfo`, `Unchanged<R>`, `UnchangedWithResult<R>`, `Live<T>`.

`Status` includes `"skipped"`, so a `switch` that checks exhaustiveness needs a case for it.
