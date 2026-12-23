---
title: "tester guide"
description: "Run several test files as one TAP stream, run tests in a browser page, and use the exit code in CI."
sidebar:
  order: 2
---

## Several test files

tester has no test runner that discovers files. Export a function from each
file, and call them from one entry file. Pass `false` as `primaryTest` so only
the entry file prints the `TAP version 13` line.

```javascript
// math.test.mjs
import tester, { equal } from "@johnhenry/tester";

export default () =>
  tester("math", function* () {
    yield equal(1 + 1, 2);
  }, false);
```

```javascript
// all.test.mjs
import math from "./math.test.mjs";
import text from "./text.test.mjs"; // written the same way

console.log("TAP version 13");
for (const suite of [math, text]) await suite();
```

Each `tester()` call writes its own plan line and summary, and numbers its
assertions from 1. A TAP reader that expects a single plan may reject the
combined stream; if yours does, put all the assertions in one test.

## CI

In Node a failing assertion sets `process.exitCode = 1`, so
`node all.test.mjs` is enough for a CI step to fail:

```json
{
  "scripts": {
    "test": "node all.test.mjs"
  }
}
```

The exit code does not cover a short test: [`plan(n)` is not
checked](/tester/#limitations). If a test can end early, assert on how far it
got.

## In a browser page

There is no exit code in a browser. `tester()` resolves to `true` or `false`,
so report that:

```html
<pre id="out"></pre>
<script type="module">
  import { ok } from "https://cdn.jsdelivr.net/npm/@johnhenry/tester@0.0.1/index.mjs";
  import { print } from "https://cdn.jsdelivr.net/npm/@johnhenry/tester@0.0.1/TAPRunner.mjs";

  const out = document.querySelector("#out");
  const log = (line) => out.append(line + "\n");

  const passed = await print(function* () {
    yield ok(document.body, "there is a body");
  }, "page", log);

  document.title = passed ? "tests passed" : "tests FAILED";
</script>
```

`print` takes the line sink as its third argument, which is how the output gets
into the page instead of the console.
