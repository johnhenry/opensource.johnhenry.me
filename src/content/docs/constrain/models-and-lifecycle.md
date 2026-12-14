---
title: "Models and lifecycle"
description: "simulate and transaction, gestures, undo and redo, snapshots, explain, and wiring a model to a view."
sidebar:
  order: 2
---

Scalar models, layouts and palettes share one lifecycle: `add`, `remove`, `replace`,
`edit`, `beginEdit`, `undo` and `redo`, plus `enable`, `disable`, `toggle`, `clear`,
`reset`, `clone`, `inspect`, `rulesFor`, `explain` and `subscribe`. The model owns its
numbers. Render accepted values, including after a rejected or limited edit.

```js
import { constrain, equal, atMost } from '@johnhenry/constrain';

const model = constrain({ start: 0, end: 10, duration: 10 });
const { start, end, duration } = model.refs;
model.add(equal(duration, end.minus(start)));
const cap = model.add(atMost(duration, 30, { name: 'Clip limit' }));
if (!cap.ok) throw new Error(cap.message);

model.edit(duration, 45);
console.log(model.explain(duration));
// { requested: 45, accepted: 30, limitedBy: ['Clip limit'] }
```

`explain` repeats the latest edit without each enabled rule in turn and lists the rules
whose removal gets closer, so it can cost one solve per rule: keep it out of pointer loops.

## simulate and transaction

Both take the same synchronous callback, run against a staged copy of the model.

```js
const edit = m => { m.edit(duration, 12); return m.value(duration); };
const trial = model.simulate(edit);   // candidate or failure, nothing committed
if (trial.ok) model.transaction(edit, { name: 'Shorten clip' });
```

- **`simulate(fn)`** always rolls back. It returns the same candidate values or failure
  that `transaction` would, and never changes values, rules, handles, undo history,
  diagnostics or subscribers.
- **`transaction(fn, { name })`** keeps the result as one undo step and at most one
  notification. Any failed step, or an exception, rolls back the whole callback. The name
  appears as `undoLabel` / `redoLabel`.
- Nesting `simulate` or `transaction`, or calling `undo`, `redo` or `beginEdit` inside
  one, throws. An `async` callback throws a `TypeError` and its model edits are rolled back.
- Rollback covers edits made through the model only. Network calls, DOM writes and changes
  to your own variables are not undone, so keep callbacks pure.

## Gestures

`beginEdit(target)` opens a gesture with `update`, `commit` and `cancel`. A changing
gesture is one undo step. Scalar gestures take numbers; layout-object and palette-color
gestures take patches.

```js
const drag = samples => {
  using gesture = model.beginEdit(duration);
  for (const seconds of samples) {
    const next = gesture.update(seconds);
    if (!next.ok) return next;      // scope exit cancels
  }
  return gesture.commit();
};
drag([8, 12, 15]);
```

`using` cancels an uncommitted gesture at scope exit. For a drag spanning DOM events, keep
the gesture and call `commit()` or `cancel()` explicitly on pointerup or pointercancel.

## Undo, snapshots and clones

- `undo()` / `redo()` with `canUndo` and `canRedo`; successful changes keep up to 100
  undo entries. `clearHistory()` forgets them.
- `model.snapshot` is a detached, JSON-safe copy of values and rules. Restore it with
  `constrain.from(snapshot)`, `createLayout.from(snapshot)` or `createPalette.from(snapshot)`.
  Restore validates and can throw, so keep your own schema version and handle bad data.
- `clone()` branches from the current state; `reset()` returns to the construction state
  (and is undoable).
- Handles returned by `add` identify rules inside one model. Subscriptions, gesture state
  and history stay local and are not saved.

## Connect a view

Subscriptions run synchronously after committed changes. `model.subscribe(listener)`
receives detached values; `model.subscribe(ref, listener)` watches one value. Both return
an unsubscribe function, and `using watch = model.observe(render)` gives a scoped one.
Avoid mutating the model inside a listener.

```jsx
import { useSyncExternalStore } from 'react';

const Duration = ({ model }) => {
  const read = () => model.value('duration');
  const seconds = useSyncExternalStore(model.subscribe, read, read);
  return <input type="range" min="0" max="30" value={seconds}
    onChange={event => model.edit('duration', event.target.valueAsNumber)} />;
};
```

Select a primitive for React: `model.values` is a new object on every read, which would
break `useSyncExternalStore`'s snapshot stability.

## Results, history and delivery on main (0.2.0, unreleased)

:::caution[Available from 0.2.0 (unreleased)]
Everything in this section is on the `main` branch of Constrain. The published package is `0.1.0`, where a failed mutation returns `reason: 'invalid' | 'conflict' | 'domain' | 'unresolved'` and there is no `outcome`, `edits` or `category`. See [Migrating from 0.1.0 to 0.2.0](/constrain/migrating-to-0-2-0/).
:::

### Read the result

Every mutation on a layout, scalar model or palette returns the same discriminated shape. Branch on `ok` first, then on `outcome`.

| `ok` | `outcome` | Meaning | Extra fields |
| --- | --- | --- | --- |
| `true` | `applied` | The mutation changed the model and every requested value was accepted. | `values`, `edits`, `handle` after `add` and `replace` |
| `true` | `adjusted` | The mutation was accepted, but the solver moved at least one requested value (a rule, bound or stage limit). | same, and at least one `edits` entry has `requested !== accepted` |
| `true` | `unchanged` | The accepted state is the same afterwards, within solver noise (1e-9): a repeated edit, an empty undo, `clear()` with no rules. It adds no undo step, sends no notification and leaves the redo stack alone, however the solver rounded. | same |
| `false` | `rejected` | Nothing changed. | `reason`, `category`, `message`, `values`, layout `draft` for conflicts |

```js
const answer = model.edit(duration, 45);
if (answer.ok) {
  console.log(answer.outcome, answer.edits);
  // 'adjusted' [{ path: 'duration', requested: 45, accepted: 30 }]
} else {
  console.warn(answer.reason, answer.message);
}
```

`edits` lists each edit target with the number you asked for and the number the solver accepted. `path` is the variable (`photo.width`, `duration`, `container.width`) or a derived edge (`photo.right`, `photo.centerX`); it is `null` when no owned path names the expression, such as a nonlinear expression. The array is empty for operations that are not edits, and a transaction concatenates the edits of its steps in order. `values` is always the accepted state, including after a rejection.

Every failure, from a mutation or from a snapshot function, has the same fields: `reason` is the stable machine code, `detail` is optional structured data (absent unless a failure has some), and `message` is human text. There is no `code` field. `category` is the coarse class every failure falls in (`invalid`, `missing`, `conflict` or `failed`, below). Messages can change between releases; reasons do not. This is the contract shared with Window Algebra and ecmanim ([ecmanim#200](https://github.com/johnhenry/ecmanim/issues/200)).

| `reason` | `category` | Class | Typical cause |
| --- | --- | --- | --- |
| `invalid-input` | `invalid` | Malformed input | Non-finite or non-numeric values, empty or unknown patch keys, bad options |
| `unknown-target` | `missing` | Absent target | An object, path or color that does not exist |
| `foreign-reference` | `missing` | Absent target | A reference from another model or a deleted object |
| `unknown-rule` | `missing` | Absent target | A handle or rule ID that is not installed |
| `limit-exceeded` | `conflict` | Refused | More than 16 objects, 64 rule groups or 2048 constraints (or, in the core, a state that has issued every rule ID) |
| `duplicate-id` | `conflict` | Refused | `presetCommand` when the instance of a preset is already applied (`detail.collision`); the `commands` module only |
| `infeasible` | `conflict` | Infeasible | Required rules and built-in limits cannot all hold |
| `domain` | `conflict` | Refused value | Palette gamut, square root of a negative, divide by zero |
| `unresolved` | `failed` | Inconclusive | The local nonlinear search did not converge. This does not prove infeasibility |

The optional [ecmanim entry](/constrain/ecmanim/) uses the same fields and adds reasons of its own, listed on its page.

Snapshot failures use the same fields and the same categories:

| `reason` | `category` |
| --- | --- |
| `malformed`, `unknown-kind`, `unsupported-version`, `future-version`, `solver-mismatch`, `incompatible-kind` | `invalid` |
| `missing-solver` | `missing` |
| `restore-failed` | `failed` |

`category` is a closed set shared with Window Algebra and ecmanim: `invalid` (malformed input, wrong types, bad options), `missing` (an unknown or stale target, rule, path or reference), `conflict` (infeasible, over a limit, domain or policy refusal) and `failed` (could not complete: an internal error, an unavailable dependency, or cancelled by the caller). Every `reason` maps to exactly one.

Three situations are kept apart. A request the model cannot read is **malformed** (`invalid-input` and its siblings). A request whose required rules cannot hold together is **infeasible** (`infeasible`) and is rejected. A request that is feasible but would pass a limit is not an error: it is **adjusted**, and `edits` shows how far the limit moved it. Code written against `0.1.0` must read `reason` where it read `code`, and `category` where it read the old `reason`; see [the 0.2.0 migration notes](/constrain/migrating-to-0-2-0/).

`simulate` and `transaction` return the same shapes. A failed step makes the whole call `rejected` with that step's `reason` and `category`, and `values` are the accepted values from before the call. A callback that throws rethrows; nothing is returned.

The vocabulary matches [Window Algebra's command outcomes](https://github.com/johnhenry/window-algebra/issues/25): `applied`, `adjusted`, `unchanged` and `rejected`, a boolean `ok`, stable error codes, and requested versus accepted geometry. Constrain's results keep their domain payloads (values, handles, drafts) and do not carry an event log.


### Travel through history

Every committed change is one history step: a single `edit`, `add`, `remove`, `replace`, `enable`, `disable`, `toggle`, `clear`, `resize`, `addObject`, `deleteObject` or `reset`, one committed `transaction`, or one committed gesture. A step is never partly undone: a transaction or gesture is one step however many calls it contained, and a cancelled gesture, a rejected transaction, a simulation and an unchanged request record nothing. `undo` and `redo` are not steps themselves.

Each step carries immutable metadata, recorded when it commits, so you can ask about history without recording commands:

```js
const { undo, redo } = model.history;   // next-to-undo first, next-to-redo first
console.log(undo[0]);
// { kind: 'transaction', label: 'Resize both', paths: ['a.width', 'b.width'], rules: [], categories: ['edit'] }
```

| Field | Meaning |
| --- | --- |
| `kind` | The mutation name, `transaction` or `gesture`. |
| `label` | The transaction's `name`, otherwise `null`. It is what `undoLabel` and `redoLabel` read. |
| `paths` | Sorted, unique: the edit targets plus every value path that moved, including values that moved because a rule propagated the change, and the paths of a deleted or added layout object. |
| `rules` | Sorted rule IDs the step added, removed, replaced (old and new), enabled, disabled or cleared. |
| `categories` | Any of `edit` (a value edit), `rule` (the rule set), `object` (layout objects or the canvas) and `reset`. A transaction has the union of its calls. |

The steps are frozen. Reading `history`, `canUndoWhere` and `canRedoWhere` never changes values, rules, history, labels, diagnostics or notifications. Metadata is computed at commit time from the values before and after (one extra read of the values per recorded step), not from stored commands, and it is not part of a snapshot.

#### Filtered undo and redo

```js
if (model.canUndoWhere({ path: 'duration' })) model.undo({ where: { path: 'duration' } });
model.redo({ where: step => step.label === 'Resize both' });
```

`where` is a predicate over a step, or a matcher with any of `label`, `kind` (exact), `path`, `category` and `rule` (the step must contain it). Every key given must match. A `where` that is neither (or an options object with another key) throws `TypeError`. `undo()`, `undo({})` and `undo({ where: undefined })` are the same plain undo. The predicate may read the model but not change it: an edit, `undo` or any other mutation inside a `where` throws `Cannot mutate during a where predicate` (the guard a notification has) and nothing moves.

These semantics are the same as `undo({ where })` and `redo({ where })` in [Window Algebra](https://github.com/johnhenry/window-algebra/blob/main/docs/api/manager.md#undoing-only-some-steps), applied to step metadata instead of a step's commands (a step matches when any of its recorded paths, rules or categories does):

- **Undo** looks from the newest step backwards and goes back through the **nearest** matching step. **Every step on the way moves too**, in order, because history holds whole states: it cannot take back one step and keep a later one that does not match. It skips back over non-matching steps; it does not reorder them.
- **Redo** looks from the next redo step forwards and goes through the **next** matching step, redoing every step before it.
- The moved steps keep their metadata, so `redoLabel`, `history.redo` and a later filtered `redo` see them.
- It is one notification, however many steps moved, and one result with the outcome `applied` (or `adjusted` or `unchanged`, as for plain `undo`) and the same `edits` shape.
- **No match** (including an empty stack) is a successful no-op: `{ ok: true, outcome: 'unchanged', edits: [], values }`, no notification, nothing moved, and the redo stack is kept.

```js
// steps, newest first: [edit total, edit c, edit b, edit a]
model.undo({ where: { path: 'b' } });   // takes back total, c and b; a stays
model.history.redo.map(step => step.paths[0]); // ['b', 'c', 'total']  (next redo first)
model.redo({ where: { path: 'c' } });   // redoes b and c; total stays undone
```

Gestures and transactions are indivisible: a `where` that matches one path a gesture touched takes the whole gesture, never one of its updates.

#### Exclusion is not skipping

Two different ideas are easy to confuse:

- **Skipping** is what filtered travel does. The steps stay in history; `undo({ where })` jumps back over those that do not match, taking them with it, and `redo` brings them back.
- **Exclusion** keeps something out of history in the first place, so plain `undo` never stops at it. Window Algebra does this per command (`history.ignore`, `history: false`). Constrain does it per **model**: create it with `history: false` and nothing is recorded (`canUndo` and `canRedo` are false, `history` is empty, `undo` and `redo` are `unchanged` no-ops) or `history: { limit: 20 }` to bound it (the oldest step is dropped first, 1 to 1000; the default is 100). Constrain has no per-mutation exclusion. To keep a change out of undo, make it on a model that does not record, or use `simulate` for a change that should never be recorded. `clearHistory()` forgets the steps and keeps the state, and `reset()` is itself a step that can be undone.

`clone()`, `createLayout.from`, `createModel.from`, `createPalette.from` and `restoreSnapshot` keep or take the setting: pass `{ history }` to the `from` functions and to `restoreSnapshot`; `clone()` copies the model's own setting.

#### Save points and dirty state

```js
model.markSaved();            // the current accepted state is the save point (a new model starts with its construction state)
model.edit('duration', 12);
model.dirty;                  // true
model.undo();
model.dirty;                  // false: back at the save point
```

`dirty` compares the accepted values and rules with the save point (within the 1e-9 solver tolerance), so it is independent of how many steps were taken: undoing back to the save point, or editing a value back to it, is clean. It needs no history and works with `history: false`. `reset()` is dirty unless the save point is the construction state. `clearHistory()` and `simulate` leave it alone. It is not part of a snapshot; `restoreSnapshot` and `clone()` start a new save point at the restored state.


#### Deliver once per frame

By default a listener runs synchronously inside the commit that changed its value, and nothing about that changes. To paint once per frame while solving and reading stay synchronous, pass a scheduler as the last argument of `subscribe` or `observe`, for the whole model or for one target:

```js
import { createFrameScheduler } from '@johnhenry/constrain';

const frame = createFrameScheduler();                         // requestAnimationFrame, or a 16 ms timer outside a browser
const stop = model.subscribe(model.refs.width, (width, previous) => draw(width), { schedule: frame });
using watch = model.observe(values => render(values), { schedule: frame });
```

`schedule` is any function that takes a task: `task => requestAnimationFrame(task)`, `queueMicrotask`, `setTimeout`-based, or a hand-driven queue for tests. The model calls it when a watched value has changed and no delivery is pending; the task reads the latest accepted value **when it runs**.

- **Coalescing, first and last.** A burst is one delivery with the last value. The second argument is the previously delivered value, so the first value of the burst is the one you already had. A burst that returns to the delivered value delivers nothing.
- **No work for an unchanged selection.** An edit that does not change the selected value schedules nothing and calls no scheduler.
- **`flush()`** delivers a pending change now (and makes the scheduled task a no-op); with nothing pending it does nothing. It throws inside `simulate`, `transaction` and a notification, where the model holds uncommitted state.
- **`cancel()`** drops a pending change. The watcher does **not** count the dropped value as seen: the next delivery's second argument is still the value the listener last received.
- **Disposal.** Calling the unsubscribe function, `dispose()` or leaving a `using` block removes the watcher and drops any pending delivery: a disposed watcher never receives a callback, even one a scheduler already holds. Both are idempotent. `pending` and `closed` report the state.
- **Reentrant edits.** A scheduled listener runs outside the commit, so it may edit the model. That edit schedules a **later** task; it is never delivered recursively. With a scheduler that runs the task synchronously (`task => task()`) the listener runs inside the commit and editing throws like any listener.
- **Rollback, simulation, undo and deletion.** A rejected edit, a rolled-back transaction and `simulate` change nothing and schedule nothing. A committed transaction, `undo`, `redo` and `reset` are one delivery each. A target that disappears (a deleted layout object) is delivered as `undefined`; undoing the deletion delivers the value back.
- **Errors.** A scheduled listener that throws is reported (`reportError`, else `console.error`) and does not stop later deliveries.
- **Shared schedulers.** `createFrameScheduler` runs every **distinct** queued task once per frame, so several watchers can share one. A scheduler that keeps only the newest task it was given (like Window Algebra's `createFrameScheduler`, which is built for one renderer) drops the other watchers' deliveries when shared: give each watcher its own, or use ours. Whatever the scheduler is, it must run the latest task it received, or the watcher never delivers again. The model never calls a scheduler's own `cancel`, since it may serve other watchers; use the scheduler's `cancel()` and `flush()` for those.
- **A scheduler that throws.** If the function you pass as `schedule` throws, the commit that triggered it reports the error (like a throwing listener) and the watcher is not left pending: the next change asks the scheduler again. `createFrameScheduler` does the same when its `requestFrame` throws.
- **`createFrameScheduler(requestFrame, cancelFrame)`.** The default `cancelFrame` (`cancelAnimationFrame`, or `clearTimeout` for the 16 ms fallback) is used only with the default `requestFrame`. A custom `requestFrame` with no `cancelFrame` cannot be cancelled in the host: `cancel()` drops the queued tasks and makes a frame that does arrive a no-op, and it never calls a default canceller on a handle it does not understand.

```js
// Browser: one paint per frame, however many pointer events moved the value.
const paint = model.subscribe(values => canvas.draw(values), { schedule: createFrameScheduler() });
addEventListener('pagehide', () => paint());

// Tests and servers, no DOM: drive the queue by hand.
const queue = [];
const watch = model.observe('width', width => seen.push(width), { schedule: task => queue.push(task) });
model.edit('width', 10); model.edit('width', 20);
queue.splice(0).forEach(task => task());   // seen is [20]
```

