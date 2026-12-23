---
title: "JavaScript API"
description: "fileable's render() options and summary, template helpers, pipeline stages, reflect() and errors."
sidebar:
  order: 4
---

Everything here is exported from `@johnhenry/fileable` (Node). For the browser entry, see
[In the browser](/fileable/browser/).

## `render(tree, options?)`

```js
import { Dir, File, Rm, render } from "@johnhenry/fileable";

const tree = Dir({ name: "d", children: [File({ name: "a", children: "1" }), Rm({ target: "old*" })] });
const summary = await render(tree, { outDir: "out", onWarning: (w) => console.warn(w.code, w.message) });
console.log(summary.written); // [ 'd', 'd/a' ]
```

`render()` does not mutate the tree, so one tree can be rendered more than once.

| Option | Meaning |
| --- | --- |
| `outDir` | Where artifacts are written. Default: the current directory. |
| `cwd` | Base for relative `src` paths. Default: `outDir`. |
| `dryRun` | Report what would be written or removed; touch nothing. |
| `cache`, `lockFile` | `cache: false` forces a full rewrite. Lock file default: `<outDir>/.fileable-lock.json`. |
| `allowExec` | Required for `cmd`. |
| `strict` | Make a symlink-to-copy fallback an error. |
| `encode` | Default `encode` for root `<Dir>`s. |
| `ipfsGateway` | Base URL for `ipfs://` sources. Default `https://ipfs.io/ipfs/`. |
| `decodeLimits` | Limits for every `<Dir src decode>`. |
| `onWarning` | Receives `{ code, message }` instead of the warning being printed. |

The summary it resolves with:

| Field | Meaning |
| --- | --- |
| `written`, `skipped`, `removed` | Paths relative to `outDir`. |
| `warnings`, `warningDetails` | Warning messages, and the same with their codes. |
| `outputs` | For each written or skipped path: `action`, `kind`, `encode`, `hash`, `root`. |
| `buildHash` | One sha256 over the whole output; the same for two identical builds. |

## Template helpers

| Helper | What it does |
| --- | --- |
| `linkTo(target, options?)` | A link to another `File` in the tree: an anchor if both are inlined into one file, a relative path otherwise. `options`: `format` (`"html"`/`"markdown"`), `text`. |
| `warn(message)` | A warning that doesn't fail the build. |
| `glob(pattern)` | Matching files, once. |
| `useCollection(pattern)` | Like `glob()`, and records a build dependency so a changed file invalidates the cache. |
| `markdownToHtml(text)` | Markdown to an HTML string. |

The builders `h()`, `dir()`, `file()` and `rm()` make the same tree without JSX; see
[In the browser](/fileable/browser/). `toFiles()` returns a tree's file contents in memory.

## Pipeline stages

`render()` runs Build, Resolve, Layout, Hash and Write. The first four are exported, for tools that want to inspect
a tree without writing it:

```js
import { Dir, File, build, resolve, layout, hash } from "@johnhenry/fileable";

const tree = Dir({ name: "dist", children: [File({ name: "a.txt", children: "A" })] });
const result = await hash(layout(await resolve(build(tree), {})));
console.log(result.artifacts.map((a) => a.outputPath)); // [ 'dist', 'dist/a.txt' ]
```

For an entry inside a `zip` or `wbn` container, `outputPath` is relative to the container, whose own path is
`containerPath`.

## `reflect(path, options?)`

The function behind [`fileable eject`](/fileable/cli/#eject): it returns the generated TSX as a string and writes
nothing (`copyAssets` excepted). Options: `contentMode` (values in `CONTENT_MODES`), `content`, `binaryMode`
(`BINARY_MODES`), `outFile` (used to work out relative `src` paths), `copyAssets`, and `onAsk`, which is required
with `contentMode: "ask"`.

```js
import { reflect } from "@johnhenry/fileable";

const source = await reflect("dist", { contentMode: "ref" });
```

## Errors

Failures throw `FileableError`, which has a stable `code`, the tree `path` and, where Node refused something,
`permission`. `describeError(error)` returns plain JSON with `code`, `message`, `exitCode` and `fatal`, and
`ERROR_CODES` maps each code to its exit code.

```js
import { File, render, describeError } from "@johnhenry/fileable";

try {
  await render(File({ name: "../escape.txt", children: "x" }), { outDir: "out" });
} catch (error) {
  console.log(describeError(error).code); // E_UNSAFE_PATH
}
```

`DEFAULT_DECODE_LIMITS` and `RATIO_GRACE_BYTES` export the [archive limits](/fileable/security/#archive-limits).
