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
