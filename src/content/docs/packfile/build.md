---
title: "Build export"
description: "Package an already-built site as one .wbn archive with the Vite or Rollup/Rolldown plugin, the CLI, or in memory."
sidebar:
  order: 3
---

These adapters package **already-built files** in packfile's
gzip(`application/webbundle`) format. They keep relative file names and bytes,
infer MIME types from extensions (unknown extensions get
`application/octet-stream`), and reject unsafe paths, names that differ only in
case, and file/directory collisions.

Install packfile as a development dependency:

```sh
npm install --save-dev @johnhenry/packfile
```

## Vite

```js
// vite.config.mjs
import { defineConfig } from 'vite';
import packfile from '@johnhenry/packfile/vite';

export default defineConfig({
  plugins: [packfile({ fileName: 'app.wbn' })],
});
```

`vite build` also writes `dist/app.wbn`. The plugin archives the finished client
output directory, including files copied from `public/`. Put it last among
plugins that modify output. It does nothing under the dev server, and it
rejects SSR builds and `build.write: false` (use `exportBuild()` for in-memory
output).

`fileName` defaults to `app.wbn` and must be a relative path ending in `.wbn`.
That destination is **reserved**: do not put a source or public asset there. An
older archive at that path is left out of the next build and replaced. Other
files already in the output directory are included, so keep Vite's default
`emptyOutDir` if you do not want stale files packaged.

## Rollup / Rolldown

```js
// rollup.config.mjs
import packfile from '@johnhenry/packfile/rollup';

export default {
  input: 'src/main.js',
  plugins: [/* other build plugins, */ packfile()],
  output: { dir: 'dist', format: 'es' },
};
```

This plugin emits `app.wbn` from the chunks and assets in its `generateBundle`
hook. Put it last. It also works with Rolldown's `generate()` without writing to
disk. Files copied outside the bundler's output (such as a separate public
directory) are not included, and it refuses to replace an asset already named
`app.wbn`.

## A directory: CLI or Node

```sh
npx @johnhenry/packfile export ./dist ./app.wbn
```

```js
import { exportDirectory } from '@johnhenry/packfile/build-node';

const result = await exportDirectory('./dist', './app.wbn');
console.log(result.sha256);
```

The destination must end in `.wbn`. It is excluded from repeated exports,
missing directories are created, and the file is replaced only after encoding
succeeds. Symlinks that are external, broken or cyclic are skipped.

## In memory (Node or browser)

```js
import { exportBuild, exportFiles } from '@johnhenry/packfile/build';

// Rollup or Rolldown's result.output, including @rolldown/browser output:
const { archive, sha256, files } = await exportBuild(result.output);

// Or your own already-built assets:
const packaged = await exportFiles({
  'index.html': '<h1>Hello</h1>',
  'assets/data.bin': new Uint8Array([0, 255]),
});
```

`archive` is a `Uint8Array` that the Node and browser `fromArchive()` can read.
`sha256` is a hex digest of those bytes. `files` lists each path, size, content
SHA-256 and `contentType`. Entries are sorted by path and no timestamp is added.

`./build` and `./rollup` use no Node built-ins. In a browser, bundle their npm
dependencies; they need Web Crypto (a secure context) and
`CompressionStream`.

## What it does not do

The whole build and archive are held in memory, and an empty build is rejected.
There is no compilation, URL rewriting, dependency fetching, secret-file
filtering or IWA signing, so check what is in your build output before you
distribute it. The `.wbn` written here is **gzip-wrapped**, not a raw Web Bundle
or a signed `.swbn`, and browsers do not open it as a website. Read it with
packfile's reader and router. For raw Web Bundles see
[Web Bundle / IWA primitives](/packfile/web-bundle/).
