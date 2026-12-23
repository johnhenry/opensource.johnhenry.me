---
title: "Live nodes"
description: "Runs that settle more than once: live(iterable), async function* and ctx.emit, backpressure, how a live run ends, and resume instead of restart."
sidebar:
  order: 3
---

Some values change by themselves: a clock, a socket, a file watch, a model streaming tokens. Rerunning the producer for
each new value would reconnect every time, so a **live run** settles more than once instead. Each settle is a new value of
the node: `version` +1, `state.result` updated, dependents run as for any settle. Live runs are opt-in, and were added in
`0.0.3`. An async iterable returned as a plain value (a `ReadableStream`, a generator object) stays a plain value.

## Going live

There are two ways, and a run may use both.

- **Pull:** return `live(iterable)`, or make `run` itself an `async function*`. Each item settles the node. A thrown error
  settles `error` and ends the run. `SKIP` and `UNCHANGED` work as items. An iterable that finishes without an item
  settles `done` with `result: undefined`.
- **Push:** call `ctx.emit(result)`, for callback sources. It settles the node at once and returns `true`; after the run
  was superseded, reset, deleted, closed or ended it returns `false` and does nothing. The run stays live until its
  promise resolves, `ctx.close()` is called, or it errors. Once a run has emitted, its resolved value no longer settles
  anything, so emit the last value before returning.

```js
import { createDataflow, live } from "@johnhenry/dataflow";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function* ticks(signal) {
  for (let n = 1; n <= 3 && !signal.aborted; n++) {
    await sleep(10);
    yield n;
  }
}

const seen = [];
const flow = createDataflow({
  run(id, { signal }) {
    if (id === "clock") return live(ticks(signal)); // each item settles "clock"
    const value = flow.get("clock").result * 10;
    seen.push(value);
    return value;
  },
});

flow.set("clock").set("scaled", { deps: ["clock"] });
flow.runAll();

// idle() does not wait for an open stream, so wait for the live run to end.
await new Promise((resolve) => {
  flow.subscribe((id, state) => id === "clock" && state.status === "done" && !state.live && resolve());
});
await flow.idle();
console.log(seen); // [10, 20, 30]
console.log(flow.get("clock").version); // 3
```

The same with `ctx.emit`, for a source that calls you:

```js
import { createDataflow } from "@johnhenry/dataflow";

const feed = new EventTarget(); // stands in for a socket or an EventSource

const flow = createDataflow({
  run(id, { emit, signal }) {
    feed.addEventListener("message", (event) => emit(event.detail), { signal });
    return new Promise((resolve) => signal.addEventListener("abort", resolve)); // stay live
  },
});

flow.set("feed").run("feed");
await Promise.resolve(); // the run starts on the next microtask

feed.dispatchEvent(new CustomEvent("message", { detail: "hello" }));
console.log(flow.get("feed").result, flow.get("feed").live); // hello true

flow.delete("feed"); // aborts the signal, which removes the listener
```

`state.live` is `true` while the run is open. The status keeps its meaning: `running` until the first settle, then the
status of the last settle. `runId` stays the same across a live run's settles.

## Backpressure

A live iterable is pulled for its next item only once everything downstream of its previous item has settled. A fast
producer therefore reaches the graph one item at a time, with nothing superseded and nothing buffered in the scheduler.

- Manual dependents are flagged `stale`, not run, so they never hold the producer. Nor do errored or `waiting` ones.
- A held live run (`run(id, { follow: false })`) flags its dependents `stale` on every settle, so it is pulled as fast as
  it yields.
- A `queue` dependent holds the producer while it has triggers waiting.
- A node that only [samples](/dataflow/events/#sample-inputs-that-are-read-but-dont-trigger) the source doesn't count.
- While the graph is paused no item is pulled.

`ctx.emit` has no backpressure: each emit settles at once, and dependents still running on an older emit are superseded.

A live node between settles isn't busy, so in a diamond below a live source the join runs once per item, after both sides
saw it.

## Ending a live run

A newer run of the node, an input change (by default), `reset()`, `delete(id)`, a failing input or a spreading skip end the
run: its `AbortSignal` aborts and its iterable's `return()` is called, so an async generator's `finally` runs. Later items
and emits are dropped.

`return()` reaches a generator only at a `yield`. One that is awaiting something (the next socket message) runs its
`finally` when that await ends, so make long waits follow `ctx.signal`, for example with `abortable()` from
[iteration](/iteration/).

`ctx.close()` ends the run from inside: later emits are refused and an open iterable is closed, but the signal doesn't
abort.

## Resume instead of restart

By default an input change restarts a live run. A node set with `resume: true` keeps its run and is told about the change
instead, through `ctx.changes` or `ctx.onChange(fn)`.

```js
import { createDataflow } from "@johnhenry/dataflow";

const values = new Map([["amount", 5]]);

const flow = createDataflow({
  run(id, ctx) {
    if (id === "amount") return values.get("amount");
    return total(ctx);
  },
});

async function total(ctx) {
  let sum = values.get("amount");
  ctx.emit(sum);
  for await (const change of ctx.changes) {
    // change: { deps, skipped, changed: ["amount"] }
    sum += values.get("amount");
    ctx.emit(sum); // a running total a restart could not keep
  }
}

flow.set("amount").set("total", { deps: ["amount"], resume: true });
flow.runAll();
await new Promise((resolve) => setTimeout(resolve, 10));
console.log(flow.get("total").result); // 5

values.set("amount", 7);
flow.invalidate("amount");
await new Promise((resolve) => setTimeout(resolve, 10));
console.log(flow.get("total").result); // 12

flow.delete("total"); // ends the run and its ctx.changes
```

- `ctx.changes` is an async iterable of `{ deps, skipped, changed }` notices. It holds one notice: notices that arrive
  before the run takes the previous one are merged. They are kept from the start of the run, and it ends when the run does.
  It is meant for one consumer.
- `ctx.onChange(fn)` calls `fn` for every notice, unmerged, and returns an unsubscribe function.
- A run that isn't live yet, an explicit `run(id)` or `runAll(...)`, and `invalidate(id)` still restart the node. A failing
  input or a spreading skip still ends it.
- A notice says which inputs changed, not what to: the run reads the values wherever they live.

`resumes(id)` reads the option back (`resume()` is the method that un-pauses the graph).
