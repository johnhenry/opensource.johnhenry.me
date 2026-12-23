---
title: "Events"
description: "Sampled inputs that are read but don't trigger, and queue: true nodes that run once per trigger, in order, instead of superseding."
sidebar:
  order: 4
---

A value is "the latest one": when an input changes, the old run is out of date, so the newest run wins. An event is "this
one happened": a click, a webhook request, a message. Each should be handled once, in order. A handler also often reads
values without being run by them: "on click, send the draft" shouldn't send on every keystroke. Two node options cover
this. Both were added in `0.0.4`, and nothing changes for a graph that uses neither.

```js
import { createDataflow, SKIP } from "@johnhenry/dataflow";

let draft = "first";
let click; // fires the "button" source
const sent = [];

const flow = createDataflow({
  async run(id, ctx) {
    if (id === "draft") return draft;
    if (id === "button") {
      ctx.emit(SKIP); // no click yet
      click = (n) => ctx.emit(n);
      return new Promise((resolve) => ctx.signal.addEventListener("abort", resolve));
    }
    const n = ctx.trigger.result; // which click this run is for
    await new Promise((resolve) => setTimeout(resolve, 10)); // a slow request
    sent.push(`click ${n}: ${flow.get("draft").result}`);
    return n;
  },
});

flow
  .set("button")
  .set("draft")
  .set("send", { deps: ["button"], sample: ["draft"], queue: true });

flow.run("button").run("draft"); // not runAll(): that would also queue a run of "send"
await flow.idle();

click(1);
click(2);
click(3);
console.log(flow.get("send").queued); // 3: none has started yet
await flow.idle();
console.log(sent); // one run per click, in order

draft = "second";
flow.invalidate("draft"); // does not send
await flow.idle();
console.log(sent.length); // 3

flow.delete("button");
```

[`examples/07-events-sample-and-queue.mjs`](https://github.com/johnhenry/dataflow/blob/main/examples/07-events-sample-and-queue.mjs)
is the repository's version.

## `sample`: inputs that are read but don't trigger

`set(id, { deps, sample: [ids] })`. A sampled input is an input in every respect but one: its settles don't trigger the
node.

- **Ordering.** The node never starts while a sampled input, or anything upstream of it, is queued or running. A cycle
  through a sampled edge is a cycle.
- **Readiness.** The node waits until each sampled input has settled. If one is failing when the node is triggered, the
  node waits, and runs once that input settles again.
- **No triggering.** A new settle of a sampled input doesn't run the node, flag it `stale`, notify a `resume` run or add to
  its queue.
- **The run sees all inputs.** `ctx.deps` lists the `deps` and then the sampled ids, and `ctx.sampled` names the sampled
  ones. `deps(id)` returns only `deps`, `samples(id)` the sampled ids. An id in both lists triggers.
- **Skips.** A skipped sampled input spreads its skip when the node is triggered, unless the node consumes it.

## `queue: true`: one run per trigger

`set(id, { deps, queue: true, queueLimit })`. A trigger is a settle of a dependency in `deps` that would run the node, or
an explicit `run(id)`, `runAll(...)` or `invalidate(id)`.

- **In order, none aborted by a newer one.** A trigger that arrives during a run waits; `state.queued` counts them.
- **`ctx.trigger`** says what a run is for: `{ type: "settle", id, status, version, result, skip? }`, or
  `{ type: "run" }` / `{ type: "invalidate" }`. `result` is the same reference as that settle's `state.result`.
- **A bound.** `queueLimit` (default `1000`, a positive integer or `Infinity`) caps the waiting triggers. Past it the
  oldest is dropped and counted in `state.dropped`.
- **Clearing.** `reset()` and `delete(id)` clear the queue. `run(id, { replace: true })` drops what is queued and
  supersedes the run in flight.
- **Live sources.** A queue node downstream of a live source gets every value in order: a pulled iterable waits for the
  queue to drain, and emitted bursts are queued.
- **Failures.** A failing input aborts the run in flight and puts its trigger back at the head of the queue, so it runs
  again once the input recovers. The interrupted run may already have done part of its work.
- **`runAll` queues too.** It gives a queue node a `{ type: "run" }` trigger as well as one per settle of its inputs, so
  start only the sources with `run(sourceId)` or `runAll({ ids })`.
- **A source that hasn't fired is `running`.** A run that will `emit` later is `running` until its first emit, so its
  dependents, and `idle()`, wait for it. Emit `SKIP` first to say "no event yet", as `button` does above.
- **Not with `resume`.** `set(id, { queue: true, resume: true })` throws a `TypeError`.

`samples(id)`, `queues(id)` and `queueLimit(id)` read the options back.
