---
title: "In the browser"
description: "@johnhenry/fileable/browser: plan a build or get its file contents without a filesystem."
sidebar:
  order: 5
---

`@johnhenry/fileable/browser` runs every stage before Write, in a bundle that needs no Node built-ins. The main
entry point can't be bundled for the browser.

## `plan()`

`plan(tree, options?, previousLock?)` reports what would be written: each artifact's `outputPath`, `hash` and
`status` (`new`, `changed` or `cached`), plus `removals` and `warnings`. It returns no file contents.
`toLockFileShape()` turns a result into the `previousLock` for the next call.

```tsx
/** @jsxImportSource @johnhenry/fileable */
import { Dir, File, plan, toLockFileShape } from "@johnhenry/fileable/browser";

const tree = (
  <Dir name="site">
    <File name="index.html"><h1>Hello</h1></File>
  </Dir>
);

const result = await plan(tree);
const again = await plan(tree, {}, toLockFileShape(result.artifacts));
// again.artifacts: every status is "cached"
```

## `toFiles()`

`toFiles(tree, options?)` returns the contents as `{ [path]: string | Uint8Array }`. It is also exported from the
main entry. The builders make trees with no JSX transform:

```js
import { toFiles, dir, file, h, rm } from "@johnhenry/fileable/browser";

const files = await toFiles(
  dir("site", [
    file("index.html", h("h1", null, "Hello")),
    file("logo.png", null, { base64: "iVBORw0KGgo=" }),
    rm("*.tmp"),
  ]),
);
// { "site/index.html": "<h1>Hello</h1>", "site/logo.png": Uint8Array }
```

- `options.existing` is an object of the same shape standing in for files already there. `onConflict` and `<Rm>`
  act on it, and it is not modified. The result is `existing`, minus removals, plus the generated files.
- Only files are returned, so an empty `<Dir>` yields nothing. Symlinks become copies.
- `encode="zip"` and `encode="wbn"` throw: use `render()` in Node for archives.
- An output path that is absolute or climbs out with `..` throws.

## What the browser entry doesn't do

Each of these throws a `FileableError`:

- a local file or module `src=`, and `env://`
- `<Dir from>` and `<Dir src decode>`
- `cmd`

`https://`, `ipfs://`, `base64` and promise sources work. `glob()` and `useCollection()` are not exported here.
