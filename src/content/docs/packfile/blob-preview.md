---
title: "Blob preview"
description: "Host a packfile FilesMap inside a browser tab or iframe with no server at all, by minting one blob: URL per file and rewriting cross-references to match."
sidebar:
  order: 4
---

```js
import { createBlobPreview } from '@johnhenry/packfile/blob-preview';
```

`createRouter()` needs something to call it — a real server, a Service
Worker, or (in `@johnhenry/packfile/browser`) at least a `fetch`-shaped
handler wired up to something. `createBlobPreview()` is for the case where
you don't want any of that: you have a `FilesMap` (from `fromDirectory()`/
`fromArchive()`, the same input `createRouter()` takes) and you just want to
point an `<iframe>` at it and have it render, entirely client-side.

It mints one `blob:` URL per file and rewrites HTML (`href`, `src`,
`srcset`, `poster`, `formaction`) and CSS (`url(...)`, `@import`) references
so they resolve to the right file's blob URL instead of 404ing.

In `.js`, `.mjs` and `.cjs` files it also rewrites ES module specifiers that
are relative (`./x.js`, `../x.js`) or root-relative (`/x.js`): static
`import`, `export ... from`, side-effect `import` and `import()` with a string
literal. The JS blobs are minted through the sibling [andbox](/andbox/)
package's `createVirtualModuleRegistry()`, exposed as `preview.registry` —
packfile has a real npm dependency on `@johnhenry/andbox` for exactly this.

```js
import { fromDirectory } from '@johnhenry/packfile';
import { createBlobPreview } from '@johnhenry/packfile/blob-preview';

const files = await fromDirectory('./static');
const preview = await createBlobPreview(files, { rootPath: 'index.html' });

document.querySelector('iframe').src = preview.entryUrl;

// later, once the iframe/tab is gone:
preview.dispose(); // revokes every blob: URL it minted
```

## API

```ts
function createBlobPreview(
  files: FilesMap,
  options?: {
    rootPath?: string; // default: "index.html"
    strict?: boolean;  // throw instead of warning on an unresolved reference
    onUnresolvedReference?: (info: {
      reason: "missing" | "cycle" | "unparseable";
      targetPath: string;
      fromPath: string;
    }) => void; // called instead of the default console.warn
  }
): Promise<{
  entryUrl: string; // blob: URL for rootPath
  resolve(path: string): string | null;
  dispose(): void; // revokes every blob: URL this call minted
  registry: VirtualModuleRegistry; // the underlying andbox registry, for advanced JS-specifier resolution
}>
```

## What this does and does not solve

This is the lighter-weight of two designs considered for hosting
packfile-packaged content client-side. It is **good enough for trusted, your
own content** — not a general solution for arbitrary/untrusted content, and
it does not attempt to solve everything a real HTTP origin gives you for
free.

**Solved:**

- Relative HTML/CSS references between packaged files, including
  root-relative `/path` references — there's no real server, but the root
  is perfectly knowable at rewrite time, so this is handled.
- One blob URL per path, shared consistently across HTML/CSS/JS wiring.
- Reference **cycles** (two pages linking to each other, or a page linking
  to itself) — structurally unsolvable with immutable blob content, since
  one edge in the cycle can't know the other's final blob URL before its
  own content is frozen. Handled gracefully: left unrewritten and reported
  via `onUnresolvedReference`, never a stale or broken blob reference.

**Not solved, and not attempted** — these are fundamental limitations of
`blob:` URLs themselves, not implementation gaps:

- Absolute-path references *constructed at runtime* (e.g. `fetch('/api/data')`
  inside a script) — only module specifiers are rewritten in JS.
- `pushState`-based client-side routing — there is no real origin for the
  router to reason about.
- Service-Worker registration from within the served content — a `blob:`
  document has no meaningful scope to register one against.

If you need a real origin, andbox has a
[Service Worker mode](/andbox/api/#service-worker-mode)
(`createSandbox({ mode: 'service-worker' })`) that serves a path-to-content
map with HTTP-shaped fetch and navigation. packfile does not use it: install a
current `@johnhenry/andbox` yourself.

A few smaller boundaries:

- Inline `<script>` and `<style>` block *contents* are left untouched (only
  attribute references and standalone `.css`/`.js` files are rewritten).
- Module cycles cannot fully load. The import that closes the cycle is left as
  written and reported with `reason: "cycle"`.
- Bare specifiers (`'react'`), absolute URLs, computed `import(expr)` and
  `new URL('./x', import.meta.url)` are left as written. Use an import map.
- A JS file that cannot be parsed is left as it is and reported with
  `reason: "unparseable"`.
