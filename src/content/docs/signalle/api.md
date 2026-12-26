---
title: "API"
description: "signal, computed, effect, createEffect, batch, untrack, DOM bindings, server-side streaming, scoped signals, cross-tab broadcast signals, and async iterables."
sidebar:
  order: 1
---

## Core API

### `signal(initialValue)`

Creates a new signal with the given initial value.

```javascript
const name = signal('John');
console.log(name.value); // "John"
name.value = 'Jane';
console.log(name.value); // "Jane"
```

### `computed(deps, computeFn)`

Creates a computed signal that derives its value from other signals.
`deps` is one signal or an array of them; `computeFn` receives their values
in the same order. `computeFn` may be synchronous or `async`:

- **Synchronous**: the first run happens inside `computed()`, so `.value`
  is correct when it returns.
- **Async**: `.value` is `undefined` until the first run settles.

`computed.ready` is a promise that resolves once the first run has settled.
After a write to a dependency, a computed is updated by a propagation wave
that may finish a tick or more later, so read new values in an effect
rather than on the line after the write. See [Timing](/signalle/timing/).

```javascript
const firstName = signal('John');
const lastName = signal('Doe');

// Synchronous: usable right away
const initials = computed([firstName, lastName], (first, last) => first[0] + last[0]);
console.log(initials.value); // "JD"

// Async: undefined until the first run settles
const fullName = computed([firstName, lastName], async (first, last) => {
  return `${first} ${last}`;
});
console.log(fullName.value); // undefined
await fullName.ready;
console.log(fullName.value); // "John Doe"

firstName.value = 'Jane';
console.log(fullName.value); // "John Doe" (not updated yet)
effect(fullName, (name) => console.log(name)); // logs "John Doe", then "Jane Doe"
```

A computed is read-only: assigning `.value` or calling `update()` throws.

#### Cleanup from a compute function

A compute function may return `[value, cleanup]`. The computed takes
`value`, and `cleanup` runs before the next recompute and on `dispose()`.

```javascript
const url = signal('/a');
const request = computed(url, (u) => {
  const controller = new AbortController();
  return [{ url: u, signal: controller.signal }, () => controller.abort()];
});

const first = request.value;
url.value = '/b';
await new Promise((resolve) => setTimeout(resolve, 0));
console.log(first.signal.aborted); // true
request.dispose(); // aborts the current controller
```

Any two-element array whose second item is a function is read this way,
so wrap such a pair in an object if it is meant to be the value.

### `effect(signal, fn)`

Creates an effect that runs when a signal's value changes.

```javascript
const user = signal({ name: 'John', age: 30 });

const unsubscribe = effect(user, (value) => {
  console.log(`User updated: ${value.name}, ${value.age}`);
});

// Logs right away: "User updated: John, 30"
user.update(u => ({ ...u, age: 31 })); // Logs: "User updated: John, 31"

// Later, to clean up:
unsubscribe();
```

### `createEffect(fn)`

Creates an effect that automatically tracks signal dependencies.

```javascript
const count = signal(0);
const doubled = computed(count, async (value) => value * 2);

const cleanup = createEffect(() => {
  console.log(`Count: ${count.value}, Doubled: ${doubled.value}`);
});
// Logs right away: "Count: 0, Doubled: undefined"
// Logs when doubled settles: "Count: 0, Doubled: 0"

await new Promise((resolve) => setTimeout(resolve, 10));
count.value = 5;
await new Promise((resolve) => setTimeout(resolve, 10)); // Logs: "Count: 5, Doubled: 10"

// Later, to clean up:
cleanup();
```

The first run is synchronous. Re-runs are scheduled with `setTimeout(0)`,
so several changes before the next run are reported once. After the cleanup
function has been called, the effect does not run again, even if a re-run was
already scheduled.

#### Nested effects

An effect created while another `createEffect` runs belongs to that one. It is
stopped before the outer function runs again, and when the outer effect is
stopped:

```javascript
const user = signal('ada');
const theme = signal('dark');

createEffect(() => {
  const name = user.value;
  createEffect(() => {
    console.log(`${name} uses ${theme.value}`);
  });
});
// Logs: "ada uses dark"

user.value = 'grace'; // Logs: "grace uses dark". The effect for "ada" is stopped
await new Promise((resolve) => setTimeout(resolve, 10));
theme.value = 'light'; // Logs once: "grace uses light"
```

What counts is how the effect is created, not where its code is. If the outer
effect dispatches an event, inserts an element or sets a signal, an effect
created by that listener, `connectedCallback` or subscriber belongs to it too.
To keep one alive, create it later with
`queueMicrotask(() => createEffect(...))`, or use `effect(signal, fn)`, which
belongs to nothing. `untrack()` does not change this.

### `batch(fn)`

Batches multiple signal updates to prevent intermediate re-renders.

```javascript
const firstName = signal('John');
const lastName = signal('Doe');
const age = signal(30);

// Without batching, this would trigger 3 separate updates
await batch(async () => {
  firstName.value = 'Jane';
  lastName.value = 'Smith';
  age.value = 28;
});
// Only one update happens after all changes are applied
```

`batch` returns a promise. It resolves when the effects that the writes trigger
have run, and rejects when a compute function or an effect throws. Await it or
catch the error. See [Timing](/signalle/timing/#batch).

### `untrack(fn)`

Runs a function without tracking dependencies.

```javascript
const count = signal(0);

createEffect(() => {
  // This will NOT create a dependency on count
  const value = untrack(() => count.value);
  console.log(`The count is ${value} (but won't update)`);

  // This WILL create a dependency
  console.log(`The count is ${count.value} (and will update)`);
});
```

### `Signal` and `Computed`

`signal()` returns a `Signal` and `computed()` returns a `Computed`, which
extends it. Both classes are exported from `@johnhenry/signalle`.

| Member | What it does |
|--------|--------------|
| `value` | Get or set the value. A write that is `Object.is`-equal to the current value does nothing. Read-only on a `Computed`. |
| `peek()` | Read the value without registering a dependency. |
| `update(fn)` | Set the value to `fn(current)`. Throws on a `Computed`. |
| `subscribe(fn)` | Call `fn` with the current value, then on every change. Returns an unsubscribe function. A `Computed` that has not settled yet calls `fn` first when it does. |
| `version` | A number that goes up on every change. |
| `dispose()`, `[Symbol.dispose]` | Drop all subscribers and dependents. A `Computed` also unsubscribes from its dependencies and runs its cleanup. |
| `ready` (`Computed`) | Resolves once the first run has settled. |
| `recompute()` (`Computed`) | Recompute if a dependency changed. Resolves to whether the value changed. |

## DOM integration

`bind()` returns a new signal that starts as `undefined`. The element keeps its
content until the signal is first set. The content is not read into the signal.

```javascript
import { signal } from '@johnhenry/signalle';
import { bind, bindAttribute, bindClass } from '@johnhenry/signalle/dom';

// Create a two-way binding with an input element
const nameInput = document.querySelector('#name-input');
const nameSignal = bind(nameInput, {
  property: 'value',
  events: ['input'],
  twoWay: true
});
nameSignal.value = 'Ada';

// Bind a signal to an attribute
const imageElement = document.querySelector('#profile-image');
const imageSrc = signal('default.jpg');
bindAttribute(imageElement, 'src', imageSrc);

// Bind a signal to a class
const themeToggle = signal(false);
bindClass(document.body, 'dark-theme', themeToggle);
```

### `bind(element, options)`

Returns the bound `Signal`. `computedBind()` takes the same options and
returns a `Computed`.

| Option | Default | Meaning |
|--------|---------|---------|
| `property` | `'textContent'` | The element property to write (and read, when two-way). |
| `events` | `[]` | Events that copy the property back into the signal. Used only with `twoWay`. |
| `twoWay` | `false` | Turn on the element-to-signal direction. |
| `render` | text, or the boolean itself | Turns the value into what is written to the property. |

The default `render` makes a string, with `""` for `null` and `undefined`. A
boolean property such as `checked` or `disabled` gets the value as it is, so
`false` unchecks the box.

### Available bindings

- `bind(element, options)` — basic element binding
- `bindAll(bindings)` — bind several elements at once;
  `{ name: { element, ...options } }` returns `{ name: signal }`
- `computedBind(element, deps, computeFn, options)` — bind a computed value
- `bindAttribute(element, attribute, signal, render)` — bind to an
  attribute; `false`, `null` and `undefined` remove it, `true` writes `"true"`
- `bindClass(element, className, signal)` — toggle a class
- `bindStyle(element, property, signal, unit)` — bind to a style property;
  `null` and `undefined` remove it
- `bindList(element, itemsSignal, renderItem, options)` — keyed list
  rendering

None of these returns an unsubscribe function. A DOM binding lasts as long
as the signal's subscribers, so to drop it, call `dispose()` on the signal
(which drops all its subscribers).

### Keyed lists: `bindList`

`bindList` renders one node per key. On each change it adds nodes for new
keys, removes nodes for keys that are gone, and moves the rest into order,
leaving the longest run that is already in order where it is. The options can
be the third argument (with `render`) or a fourth one after `renderItem`.

```js
import { signal } from '@johnhenry/signalle';
import { bindList } from '@johnhenry/signalle/dom';

const todos = signal([{ id: 1, text: 'Write tests', done: false }]);

bindList(document.querySelector('#todos'), todos, {
  key: 'id', // or (item, index) => key; the default is item.id
  render: (todo) => {
    const li = document.createElement('li');
    li.textContent = todo.text;
    return li;
  },
  // Called for an existing key whose item changed. Patch the node in place.
  update: (li, todo, index, previous) => {
    li.textContent = todo.text;
    li.classList.toggle('done', todo.done);
  },
});

// Replace only the item that changed; the others keep their references.
todos.value = todos.value.map((t) => (t.id === 1 ? { ...t, done: true } : t));
```

- An item has changed when `equals(previous, item)` is false. The default is
  `Object.is`, so replace a changed item with a new object; an object mutated
  in place is not seen as changed.
- `render` may return `{ node, update }`, and that node's own `update` is used.
- Without any `update`, an existing node is never re-rendered.
- `update` does not run when only an item's index changes.
- Keys must be unique. A repeated key logs one `console.warn` and the later
  items with that key are skipped.
- `bindList` only moves or removes the nodes it created. Other children of
  the container are left alone.

## Server-side streaming

```js
import { signal } from '@johnhenry/signalle';
import { toSSEResponse } from '@johnhenry/signalle/stream';

const feed = signal({ count: 0 });

// Returns a Response with Content-Type: text/event-stream
// that automatically pushes updates when the signal changes
const response = toSSEResponse(feed, {
  event: 'update',  // SSE event name (optional)
  cors: true         // Set CORS headers (optional, default false)
});
```

### `toSSEResponse(signal, options?)`

Creates a Server-Sent Events `Response` from a signal. The stream pushes a
new SSE message whenever the signal's value changes.

The response has `content-type: text/event-stream`,
`cache-control: no-cache` and `connection: keep-alive`. The stream does not
end on its own; cancelling it unsubscribes from the signal.

In a server, return it from a request handler:

```js
const handler = (request) => toSSEResponse(feed, { event: 'update' });
```

Options:

- `transform` (function) — transform the value before sending (default:
  `JSON.stringify`). A result with several lines is sent as one `data:` field
  per line, which a client joins with newlines again
- `event` (string) — SSE event name
- `sendInitial` (boolean) — whether to send the signal's current value
  immediately (default: `true`)
- `cors` (boolean or string origin) — set CORS headers

### `toReadableStream(signal, options?)`

The lower-level primitive behind `toSSEResponse`: converts a signal into a
`ReadableStream<Uint8Array>` of UTF-8 encoded, SSE-formatted chunks, for
cases where you need the stream itself rather than a full `Response`. It
takes the same options except `cors`.

## Scoped signals

```js
import { createScope } from '@johnhenry/signalle/scope';

const scope = createScope();

const count = scope.signal(0);
const doubled = scope.computed(count, async (v) => v * 2);

const cleanup = scope.createEffect(() => {
  console.log(`Count: ${count.value}, Doubled: ${doubled.value}`);
});
// Logs "Count: 0, Doubled: undefined", then "Count: 0, Doubled: 0"

await new Promise((resolve) => setTimeout(resolve, 10));
count.value = 5;
await new Promise((resolve) => setTimeout(resolve, 10)); // Logs: "Count: 5, Doubled: 10"

scope.dispose(); // Cleans up the effects created in this scope
```

### `createScope()`

Creates an isolated signal context, safe for multi-tenant / concurrent
server use (e.g. one scope per request). Returns:

- `scope.signal(initialValue)` — scope-isolated `signal()`
- `scope.computed(deps, fn)` — scope-isolated `computed()`
- `scope.effect(signal, fn)` — scope-isolated `effect()`
- `scope.createEffect(fn)` — scope-isolated `createEffect()` (see warning
  below)
- `scope.batch(fn)` — scope-isolated `batch()`
- `scope.untrack(fn)` — scope-isolated `untrack()`
- `scope.dispose()` — cleans up the effects created in this scope. It does
  not dispose scoped computeds, which keep updating

The object also has `[Symbol.dispose]`, so `using scope = createScope()`
disposes it at the end of the block. The class behind it is exported as
`SignalScope`.

### Auto-tracking isolation: use `scope.createEffect`, not the top-level `createEffect`

Signals, computeds, `effect()`, `batch()`, and `untrack()` created through
a scope are fully isolated from every other scope — they hold their own
independent state.

The **top-level `createEffect`** imported from `@johnhenry/signalle` is different:
its automatic dependency tracking is implemented with a single tracker
shared by the whole process (a module-static field). Because of that, **it
will not auto-track signals created via `scope.signal()`/
`scope.computed()`** — reading a scoped signal inside a plain, top-level
`createEffect(...)` simply won't register a dependency. This is
intentional (it's what prevents scopes from leaking into each other), but
it means the top-level `createEffect` must never be used as your
auto-tracking mechanism for scoped signals, and is unsafe as an isolation
boundary between concurrent logical contexts (e.g. two concurrent server
requests) in general.

Use **`scope.createEffect(fn)`** instead whenever you need auto-tracking
inside a scope. It has its own independent tracker state per scope, so
multiple scopes' `createEffect` calls — even interleaved within the same
event-loop tick — never corrupt each other's dependency tracking.

## Broadcast signals

Signals that stay in sync across browser tabs, iframes, or workers via
`BroadcastChannel`.

```js
import { createBroadcastSignal } from '@johnhenry/signalle/broadcast';

// Every `createBroadcastSignal(initial, channelName)` call that shares the
// same channel name — in any tab, iframe, or worker — stays in sync.
const sharedCount = createBroadcastSignal(0, 'shared-count');

sharedCount.subscribe((value) => {
  console.log('Count is now:', value);
});

// Setting the value here also updates every other tab/worker listening on
// the 'shared-count' channel.
sharedCount.value = 1;

// Clean up: closes the underlying BroadcastChannel
sharedCount.dispose();
```

### `createBroadcastSignal(initialValue, channelName?)`

Creates a signal backed by a `BroadcastChannel`. Values are
`structuredClone`d before being compared/stored/broadcast, so they must be
structured-clone-safe (plain objects, arrays, primitives, etc. — no
functions or DOM nodes).

- `initialValue` — the signal's starting value (local to this instance
  until it hears from a peer)
- `channelName` (optional) — the `BroadcastChannel` name to synchronize
  on; defaults to `'default-signal'`

Returns an object with `value` (get/set), `subscribe(fn)`, and
`dispose()`. It is not a `Signal`: it has no `peek()` or `update()`,
`computed()` throws on it, and `createEffect()` does not track it. Use
`effect()`, `subscribe()` or `toAsyncIterable()`.

A new instance asks its peers for their current value. If one has been
written to, the newcomer takes that value shortly after construction, not at
once. Otherwise it keeps `initialValue`.

### `generateWorkerCode(signalCode, name?)`

Generates a self-contained string of worker code that embeds the
`BroadcastSignal` implementation plus a `createBroadcastSignal`-equivalent
factory (bound to `name`, default `'createBroadcastSignal'`), so it can be
dropped into a `Worker`/`Blob` URL without a bundler:

```js
import { generateWorkerCode } from '@johnhenry/signalle/broadcast';

const workerCode = generateWorkerCode(`
  const sharedCount = createBroadcastSignal(0, 'shared-count');
  sharedCount.subscribe((value) => postMessage(value));
`);

const blob = new Blob([workerCode], { type: 'application/javascript' });
const worker = new Worker(URL.createObjectURL(blob));
```

**Before using `generateWorkerCode()`, read the [Security
model](/signalle/security/) page.** It performs plain string
interpolation into a JS source string with no sandboxing — equivalent to
`eval()` with a Worker/Blob indirection on top.

## Async iterables

`@johnhenry/signalle/iterable` converts between signals and async iterables.
It does not use the DOM.

```js
import { signal } from '@johnhenry/signalle';
import { toAsyncIterable, fromAsyncIterable } from '@johnhenry/signalle/iterable';

// Signal -> async iterable
const count = signal(0);
const ac = new AbortController();
setTimeout(() => { count.value = 1; }, 10);

for await (const value of toAsyncIterable(count, { signal: ac.signal })) {
  console.log(value); // 0, then 1
  if (value === 1) break; // break, return() or ac.abort() unsubscribes
}

// Async iterable -> signal
async function* priceFeed() {
  yield 10;
  yield 11;
}

const { signal: price, dispose, done } = fromAsyncIterable(priceFeed(), null);
price.subscribe((p) => console.log(p)); // null, 10, 11
await done; // rejects if the source throws
dispose(); // here a no-op: the source has finished
```

### `toAsyncIterable(signal, options?)`

Returns an async iterator (also an async iterable) of the values of anything
with `subscribe(fn)`: a `Signal`, a `Computed`, a scoped signal or a
broadcast signal.

| Option | Default | Meaning |
|--------|---------|---------|
| `signal` | none | An `AbortSignal`. Aborting completes the iteration; it does not reject. |
| `initial` | `true` | Yield the current value first. |
| `latest` | `true` | Keep only the newest unread value. With `false`, queue every change. |
| `limit` | unbounded | With `latest: false`, the queue size. Past it, the oldest value is dropped. |

- A value `Object.is`-equal to the previous one is not yielded again.
- The subscription starts when you call the function, not at the first
  `next()`. An iterator you never read stays subscribed until you call
  `return()` or abort.
- Two loops over one iterator split its values. Call `toAsyncIterable()` once
  per reader.
- Disposing the source signal does not end the iteration.

### `fromAsyncIterable(iterable, initial, options?)`

Returns `{ signal, dispose, done }`, plus `[Symbol.dispose]` for `using`.
`signal` is a new `Signal` that starts at `initial` and takes each value the
iterable yields. `options.signal` is an `AbortSignal`.

- `dispose()` (or aborting) stops the writes and calls the iterator's
  `return()`.
- `done` resolves when the source ends or is disposed, and rejects if the
  source throws. Ignoring it does not cause an unhandled rejection. On an
  error the signal keeps its last value.
- Sync iterables throw a `TypeError`; wrap one in an `async function*`.

## Exports

| Export | Description |
|--------|-------------|
| `@johnhenry/signalle` | Core: `signal`, `computed`, `effect`, `createEffect`, `batch`, `untrack`, `Signal`, `Computed` |
| `@johnhenry/signalle/dom` | DOM bindings: `bind`, `bindAll`, `computedBind`, `bindAttribute`, `bindClass`, `bindStyle`, `bindList` |
| `@johnhenry/signalle/stream` | Server: `toReadableStream`, `toSSEResponse` |
| `@johnhenry/signalle/scope` | Isolation: `createScope`, `SignalScope` |
| `@johnhenry/signalle/broadcast` | Cross-tab/worker sync: `createBroadcastSignal`, `generateWorkerCode` |
| `@johnhenry/signalle/iterable` | Async iterables: `toAsyncIterable`, `fromAsyncIterable` |
