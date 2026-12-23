---
title: "Preview values from a Worker"
description: "A complete worker and page for inspectable: run a cell in a Web Worker, send its preview to <value-inspector>, expand handles on demand and release them on rerun."
sidebar:
  order: 1
---

The values stay in the Worker. The page gets previews, and asks for deeper levels by handle. Every request carries an
`id`, so a reply can be matched to the call that asked for it.

The bare imports below assume a bundler that handles module Workers. Without one, import from a CDN URL in both files
(an import map does not apply inside a Worker).

## The Worker

```js
// worker.js
import { createInspector } from "@johnhenry/inspectable";

const inspector = createInspector({ depth: 1 });
const cells = {
  "cell-1": () => ({ greet: (name) => `hi ${name}`, nested: { deep: { answer: 42 } } }),
};

self.onmessage = ({ data: { id, type, cell, handle } }) => {
  try {
    let result;
    if (type === "run") {
      inspector.release(cell); // let the previous value of this cell go
      result = inspector.serialize(cells[cell](), { scope: cell });
    } else if (type === "expand") {
      result = inspector.expand(handle); // undefined once released
    } else if (type === "release") {
      inspector.release(cell);
    }
    self.postMessage({ id, result });
  } catch (error) {
    self.postMessage({ id, error: String(error?.message ?? error) });
  }
};
```

## The page

```html
<value-inspector open></value-inspector>
<script type="module" src="./main.js"></script>
```

```js
// main.js
import "@johnhenry/inspectable/global"; // registers <value-inspector>

const worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
const waiting = new Map();
let nextId = 0;

worker.onmessage = ({ data }) => {
  const reply = waiting.get(data.id);
  if (!reply) return;
  waiting.delete(data.id);
  if (data.error) reply.reject(new Error(data.error));
  else reply.resolve(data.result);
};

function askWorker(message) {
  return new Promise((resolve, reject) => {
    const id = nextId++;
    waiting.set(id, { resolve, reject });
    worker.postMessage({ id, ...message });
  });
}

const view = document.querySelector("value-inspector");
view.expand = (handle) => askWorker({ type: "expand", handle });
view.value = await askWorker({ type: "run", cell: "cell-1" });
```

## Release and restart

- Running a cell again releases its old handles first. A viewer still showing the old preview gets `(no longer
  available)` when it expands one.
- Send `{ type: "release", cell }` when a cell is removed.
- If you terminate the Worker (a cell that loops forever, say), every handle goes with it. Reject the requests still in
  `waiting`, start a new Worker and run the cells again. This example has no timeout; add one if the values are not
  yours.
