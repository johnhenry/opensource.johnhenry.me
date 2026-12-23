---
title: "States and guarantees"
description: "dataflow's six node statuses, what every state object carries, its scheduling guarantees (glitch-free propagation, newest run wins, errors wait, manual nodes stay put, cycles are refused, skips spread), held runs and the equality cut-off."
sidebar:
  order: 1
---

## States

| Status | Meaning |
| --- | --- |
| `idle` | Never run, or reset. |
| `waiting` | Asked to run, but an input is missing, errored, or hasn't run yet. Runs by itself once the input arrives. |
| `running` | `run` was called and hasn't settled. |
| `done` | The last run resolved. `state.result` holds what `run` returned. |
| `skipped` | The last run returned `SKIP` / `skip(reason)`, or an input was skipped and the skip spread here (see [Skipping](/dataflow/skipping/)). `state.skip` is `{ source, reason }`. |
| `error` | The last run threw or rejected (`state.error`), or the node is on a dependency cycle (`state.cycle === true`). |

## The state object

`get(id)`, `onChange` and `subscribe` give you a `NodeState`:

| Key | Value |
| --- | --- |
| `status` | One of the six above. |
| `version` | Settles of the node's own runs. Each item or emit of a live run counts; `UNCHANGED` doesn't. |
| `runId` | Started runs, plus supersessions and resets. |
| `result` | What the last run returned. |
| `error` | What it threw, or the cycle error. |
| `skip` | `{ source, reason }`, only while `skipped`. |
| `stale` | A manual node whose inputs or definition changed since its last run, or a dependent a [held run](#held-runs) didn't rerun. |
| `unchanged` | The last run returned [`UNCHANGED`](#equality-cut-off). |
| `cycle` | The node is on a dependency cycle. |
| `live` | The run is [live](/dataflow/live/): it can settle again. |
| `queued`, `dropped` | Only on a [`queue: true`](/dataflow/events/#queue-true-one-run-per-trigger) node: triggers waiting, and triggers dropped at its limit. |

`result` and `error` are absent until a run sets them.

Things the table doesn't say:

- **There is no "queued" status.** A queued node keeps showing its previous status (often `done`) until it starts
  `running`. If a UI needs a "queued" badge, track your own calls.
- **"Never run" and "asked to run" differ.** A node nobody asked to run stays `idle` when an input fails. A node that was
  queued (by `run`, `runAll` or an upstream change) becomes `waiting` instead, and runs once its input recovers.
- **`waiting` resolves only when an input settles** (`done`, or `skipped`, which then spreads). Adding a missing input
  with `set()` doesn't wake its dependents; running that input does.
- **`version` counts settles, errors and the node's own skips included.** A skip spreading from an input isn't a run, and
  `UNCHANGED` isn't a new value, so both leave `version` alone. `runId` also moves when a run is superseded (including by
  a spreading skip), the node is marked `waiting`, or the graph is `reset()`, so a late result can always be recognized
  as stale.
- **`result` is cleared on error and on skip** (`result: undefined`) and by `reset()`. It is not cleared when a node
  becomes `waiting`, or goes to `error` because of a cycle, so check `status` before reading it.
- **Listeners get a copy.** `onChange` and `subscribe` receive a snapshot of the state, and `get(id)` returns a copy too;
  mutating either changes nothing in the scheduler.

## Guarantees

- **Glitch-free.** A node never starts while anything upstream of it is queued or running. In a diamond (`a → b`,
  `a → c`, `b + c → d`), changing `a` runs `d` once, after both `b` and `c`.
- **Newest run wins.** Rerunning a node while a previous run is in flight aborts the previous run's `AbortSignal` and
  drops its result, even if it settles later. Write your side effects behind `if (!signal.aborted)`. A
  [`queue: true`](/dataflow/events/#queue-true-one-run-per-trigger) node is the exception: its triggers queue instead.
- **Errors don't cascade as errors.** When a node fails, its dependents become `waiting`, not `error`; only the node
  that broke shows an error, and the dependents rerun on their own once it's fixed.
- **Manual nodes stay put.** A node with `autorun: false` keeps its last result when inputs change, and is flagged
  `stale: true` until you `run` it. One exception: if an input fails, the manual node becomes `waiting`, and it then
  runs by itself when the input recovers.
- **Cycles are refused, not looped.** Every node on a cycle goes to `error` with `cycle: true` as soon as the edge is
  added, and comes back to `idle` when the cycle is broken. A self-dependency is a cycle.
- **Skips spread, they don't stall.** A node that returns `SKIP` is `skipped`, and so is every dependent, without
  running, until one that declared `consumesSkip` decides what to do. Nothing changes for a graph that never skips. See
  [Skipping](/dataflow/skipping/).

What "newest run wins" does not cover:

- **It drops the result, not the work.** The superseded `run` keeps going until it checks `signal.aborted` (see
  [Limitations and traps](/dataflow/limitations/)).
- **Write-then-return races are yours.** In the quick start, `values.set(id, value)` is guarded by the signal. Without the
  guard, a slow stale run can still overwrite the value you keep elsewhere, even though dataflow drops its
  `state.result`. [Example 02](https://github.com/johnhenry/dataflow/tree/main/examples) is that case.

What a manual node does and doesn't do:

- `invalidate(id)` on a manual node marks it `stale` only if it is `done` or `skipped`. On an `idle` manual node it
  does nothing.
- `runAll({ all: false })` skips manual nodes; plain `runAll()` runs them too.
- `run(id)` runs any node, whatever its `autorun` flag, and its autorun dependents follow, unless you pass
  `follow: false`.

## Held runs

`run(id, { follow: false })` runs one node and holds what is below it. `runAll({ ids, follow: false })` runs exactly the
nodes in `ids`, in dependency order, and holds every dependent outside the set. Added in `0.0.2`.

- A `done` or `skipped` dependent keeps its result and is flagged `stale`; nothing below it is touched. It reruns when
  you `run` it, or when an input changes again and that run follows normally.
- A dependent that is `waiting` was already asked to run, and runs when its input recovers. A dependent that is queued
  anyway (in the same `runAll`, or by another `run`) runs.
- The request stands until the node starts. A node held while its input is broken waits, and its dependents are still
  held when it finally runs. The latest request for a queued node wins.
- A held run that returns `SKIP` flags its `done` dependents `stale` instead of spreading the skip to them.
- Choosing the set for "run up to here" is yours: `deps`, `get` and `order` have what it needs.

## Equality cut-off

The scheduler doesn't hold values, so it can't tell that a new value equals the old one; you can. Return `UNCHANGED`
from `run` and the node settles `done` with `unchanged: true`, and dependents that already ran on the value are left
alone. Added in `0.0.2`.

```js
import { createDataflow, UNCHANGED } from "@johnhenry/dataflow";

const values = new Map();
const ran = [];
const formulas = {
  price: () => 50,
  band: (price) => (price > 40 ? "high" : "low"),
  label: (band) => `price is ${band}`,
};

const flow = createDataflow({
  async run(id, { deps, signal }) {
    ran.push(id);
    const value = await formulas[id](...deps.map((d) => values.get(d)));
    if (signal.aborted) return value;
    if (values.has(id) && Object.is(values.get(id), value)) return UNCHANGED; // your equality
    values.set(id, value);
    return value;
  },
});

flow.set("price").set("band", { deps: ["price"] }).set("label", { deps: ["band"] });
flow.runAll();
await flow.idle();

ran.length = 0;
formulas.price = () => 60;
flow.invalidate("price");
await flow.idle();
console.log(ran); // ["price", "band"]: "band" returned UNCHANGED, so "label" did not rerun
console.log(flow.get("band").unchanged); // true

ran.length = 0;
formulas.price = () => 10;
flow.run("price", { follow: false });
await flow.idle();
console.log(ran); // ["price"]
console.log(flow.get("band").stale); // true
```

- `version` doesn't move and `runId` does (it was a run). `state.result` keeps the previous result; return
  `unchanged(result)` to replace it.
- Dependents that are `waiting`, or that never ran, still run: they have no result for this value yet.
- It only counts after a `done`. After a first run, an error, a skip, a cycle or a `reset()` there is nothing to compare
  with, so it counts as a new value.
- Like `SKIP` it can't cross `postMessage`: a Worker returns its own marker and your `run` maps it.
