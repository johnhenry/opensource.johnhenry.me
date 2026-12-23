---
title: "Transactions, edit sessions and explain"
description: "Command results, one-step transactions, edit sessions, geometry policies, extension data, explain and undo checkpoints, each with a snippet that runs in Node."
sidebar:
  order: 3.5
---

The manager methods below came in 0.2.0 (checkpoints in 0.3.1, extension data in 0.3.0).
Each snippet runs on its own in Node, with no DOM. The [manager
reference](/window-algebra/api/manager/) has the whole story for each.

## Results and transactions

Every command returns one shape, `{ ok, outcome, edits, … }`. Branch on `ok`, then on
`outcome` (`applied`, `adjusted`, `unchanged`, `rejected`). A transaction runs a callback
on a staged manager and commits it as one undo step, or keeps nothing.

```js
import { createWindowManager, createState } from "@johnhenry/window-algebra";

const wm = createWindowManager({ history: true, state: createState({ layout: { type: "floating" } }) });
wm.create({ id: "left", mode: "floating", placement: { x: 0, y: 0, width: 300, height: 200 }, constraints: { maxWidth: 350 } });
wm.create({ id: "right", mode: "floating", placement: { x: 320, y: 0, width: 300, height: 200 } });

const clamped = wm.resize("left", { width: 9999 });
console.log(clamped.outcome, clamped.edits[0].accepted); // adjusted 350

const out = wm.transaction((tx) => {
  tx.resize("left", { width: 200 });
  tx.edit("right", { x: 220, width: 380 });
}, { name: "Resize pair" });
console.log(out.ok, wm.undoLabel); // true Resize pair
wm.undo();                          // both windows go back together
console.log(wm.getState().windows.left.placement.width); // 350
```

The callback is synchronous; an async one throws. See [Results](/window-algebra/api/manager/#results-ok-outcome-edits-change)
and [Transactions and simulation](/window-algebra/api/manager/#transactions-and-simulation).

## Edit sessions

Commands that share a `gesture` token are one undo step. `wm.beginEdit` gives a custom
grip, a keyboard shortcut or a script the same thing a pointer drag gets, as a session
with `update`, `commit` and `cancel`.

```js
import { createWindowManager, createState } from "@johnhenry/window-algebra";

const wm = createWindowManager({ history: true, state: createState({ layout: { type: "floating" } }) });
wm.create({ id: "editor", mode: "floating", placement: { x: 100, y: 100, width: 400, height: 300 } });

{
  using edit = wm.beginEdit("editor", { kind: "resize", edge: "se", label: "Resize editor" });
  edit.update({ dx: 50, dy: 20 });
  edit.update({ dx: 120, dy: 60 });  // totals since the session began
  edit.commit();                      // leaving the block without this cancels
}
console.log(wm.getState().windows.editor.placement.width, wm.undoLabel); // 520 Resize editor
```

`using` needs a runtime with explicit resource management; without it, call
`edit.cancel()` yourself on the paths that do not commit. See [Gesture
intent](/window-algebra/api/manager/#gesture-intent) and [Edit
sessions](/window-algebra/api/manager/#edit-sessions-beginedit).

## Geometry policies

A policy is a plain object that shapes `window/move` and `window/resize`: a preference (a
grid, a magnet) that a requirement (stay on the stage) can override, plus companions that
move with the edited window. Policies are ordered and see the whole edit.

```js
import { createWindowManager, createState } from "@johnhenry/window-algebra";

const grid = { name: "grid", prefer: (r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Math.round(v / 20) * 20])) };
const wm = createWindowManager({ policies: [grid], state: createState({ layout: { type: "floating" } }) });
wm.create({ id: "a", mode: "floating", placement: { x: 0, y: 0, width: 120, height: 80 } });

const out = wm.move("a", { x: 143, y: 57 });
console.log(out.outcome, wm.getState().windows.a.placement.x, wm.getState().windows.a.placement.y); // adjusted 140 60
```

See [Geometry policies](/window-algebra/api/manager/#geometry-policies).

## Extension data

`state.extensions` holds plain JSON that a package keeps under its own namespace. It is
saved, undone and replayed with the state, validated if you register the namespace, and a
policy can read it.

```js
import { createWindowManager } from "@johnhenry/window-algebra";

const NS = "example/notes";
const wm = createWindowManager({
  history: true,
  extensionData: { [NS]: { version: 1, validate: (v) => Array.isArray(v?.notes) || { reason: "needs-notes" } } },
});
console.log(wm.setExtensionData(NS, { notes: "oops" }).reason); // invalid-extension-data
wm.setExtensionData(NS, { notes: ["first"] });
console.log(wm.extensionData(NS)); // { notes: [ 'first' ] }
wm.undo();
console.log(wm.extensionData(NS)); // undefined
```

See [Extension data](/window-algebra/api/extensions/).

## Explain

`@johnhenry/window-algebra/explain` is opt-in. `wm.inspect` keeps what was requested, what
was accepted and what was measured apart; `wm.explain` returns coded reasons;
`wm.explainCommand` is a dry run that says whether a command would be accepted and why.

```js
import { createWindowManager, createState } from "@johnhenry/window-algebra";
import * as explain from "@johnhenry/window-algebra/explain";

const wm = createWindowManager({ explain, state: createState({ layout: { type: "floating" } }) });
wm.create({ id: "editor", mode: "floating", placement: { x: 0, y: 0, width: 300, height: 200 }, constraints: { maxWidth: 400 } });

const ask = wm.explainCommand({ type: "window/resize", id: "editor", width: 5000 });
console.log(ask.available, ask.wouldBe.outcome); // true adjusted
console.log(ask.because.map((r) => explain.describeReason(r))[1]); // The window's max-width limit set the accepted size.
```

See [Inspect and explain](/window-algebra/api/manager/#inspect-and-explain).

## Checkpoints

A host with its own undoable changes (a text edit, an agent step) can put them on the same
undo stack. `wm.checkpoint(label)` records one undo step with no change to the state, and
the host pairs its own action with it by listening.

```js
import { createWindowManager } from "@johnhenry/window-algebra";

const wm = createWindowManager({ history: true });
wm.checkpoint("Type hello");           // the host just applied its own edit
console.log(wm.undoLabel, wm.canUndo); // Type hello true
```

See [Hosts that record their own undo steps](/window-algebra/api/manager/#hosts-that-record-their-own-undo-steps).
