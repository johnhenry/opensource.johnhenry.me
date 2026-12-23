---
title: "Plugins"
description: "Custom renderers for TRANSFORM: JavaScript plugins in a Node permission sandbox, import-free WebAssembly plugins, the first-party image plugin, and external tools."
sidebar:
  order: 5
---

A plugin turns an input (a file, a value, or one element of a list) into one or more output files. Use one when
templates aren't enough: a motion graphic from text, OpenGraph cards, minifying, syntax highlighting, image variants.

## A JavaScript plugin

One ES module ending in `.mjs`, **in its own folder** (a plugin placed directly in the context root is refused, because
a plugin can read its whole folder):

```js
// plugins/upper/upper.mjs
export const apiVersion = 1;
export const cache = true;              // deterministic: results may be cached and reused
export async function transform(request) {
  return { bytes: (request.input?.text ?? request.options?.text ?? '').toUpperCase() };
}
```

```dockerfile
IMPORT posts FROM ./posts AS markdown      # posts with frontmatter, for the FOR line
PLUGIN upper FROM ./plugins/upper/upper.mjs
TRANSFORM ./title.txt WITH upper TO /title.txt
TRANSFORM WITH upper TO /cards/${post.slug}.txt OPTIONS text=${post.title} FOR post IN posts
TRANSFORM --include=*.txt ./notes/ WITH upper TO /notes/*
EXPORT / AS directory
```

```sh
sitefile build --allow-plugin upper     # or --allow-plugins for every PLUGIN
```

The request carries `dest`, `options` (always strings), `input` (`path`, `name`, `bytes`, and `text` when the bytes are
UTF-8) for a file source, `data` for a value import, and `item` under `FOR`. Return a string, a `Uint8Array` or
`{ bytes }` for one file, or `{ files: { "a.svg": …, "sub/b.png": … } }` for several under a `dest` ending in `/`.
Throwing fails the build with `E_PLUGIN` and your message; `console.log` becomes a build warning.

A directory source calls `transform` once per file, in path order: `TO /out/` gives each call a directory `dest`,
`TO /out/*` the same file name, and `TO /out/*.png` the name with another extension.

**`cache`.** `export const cache = true` says the plugin is deterministic, and `cache = false` that its results must
never be stored or reused. A plugin that exports neither is still cached, with one warning per build. A JavaScript
plugin is one Node process for the whole build, so module-level state carries over from one call to the next: keep
`transform()` a function of its request.

## The sandbox, and why there is still a flag

Each JavaScript plugin runs in its own Node process under Node's permission model, readable access limited to its own
folder:

| A plugin can | A plugin cannot |
| --- | --- |
| read files in its own folder | read other files, including your project |
| import `node:` built-ins and files in its folder | write files, spawn processes, use workers or native addons |
| use CPU, and memory up to `--plugin-memory` | open network connections, or see environment variables |

Each call has a time limit (`--plugin-timeout`, default 60 s) and results are capped at 64 MiB. `--plugin-memory <MiB>`
(default 1024) is the plugin's JavaScript heap limit; a plugin that passes it fails with `E_PLUGIN`. Buffers and typed
arrays live outside the heap and are only bounded indirectly. The process gets an empty environment (on Windows, since
0.0.8, `SystemRoot` only, which Node needs to start).

**Which Node runs plugins.** The sandbox is only as strong as the Node binary that enforces it. That binary is
`--node /absolute/path`, else `$SITEFILE_NODE`, else the Node running the npm CLI (the Rust binary uses `node` on
`PATH`). Before the first plugin starts, its `--version` must be at least 26.0.0, because older permission models do
not block sockets; an older binary fails the build at the `PLUGIN` line. The binary that passed is printed.

Node calls its permission model a seat belt for trusted code, not a defence against malicious code. A plugin is code
from the repository you are building, so it runs only when you allow it by name. Without the flag, the build stops at
the `PLUGIN` line before any import is fetched or any plugin starts. `validate` and the language server never run
plugins; `inspect` builds in memory, so it needs the flag like `build`.

**What `INTEGRITY` pins.** On a JavaScript plugin, `INTEGRITY sha256:…` is the digest of the whole folder (every file
the plugin can read), since 0.0.3. A changed, added or removed file fails with `E_INTEGRITY` before any plugin starts,
and the error gives the folder's current digest, so the easy way to pin is to write any digest and copy the one from
the error. A pinned folder may not contain symlinks. On a WebAssembly plugin it is the digest of the module file.

## WebAssembly plugins

A `.wasm` plugin that **imports nothing** (checked before the build starts) can only compute: no files, network,
clock, randomness or processes, under a time and memory limit (wasmtime in Rust, V8 in TypeScript). That is a real
sandbox, so it needs no flag. A `.wasm` path that is a symlink to a JavaScript file runs as JavaScript and needs the
flag.

The module is built for `wasm32-unknown-unknown` and exports `memory`, `sitefile_alloc(len) -> ptr` and
`sitefile_transform(ptr, len) -> i64` (the result pointer in the high 32 bits, its length in the low 32). The request
is the same object as UTF-8 JSON with `input.bytes` base64-encoded; the result is JSON: `{"text"}`, `{"bytes"}`
(base64), `{"files"}` or `{"error"}`. Each call gets a fresh instance, so nothing carries over and results are always
cacheable.

On main, in the next release: a module may have one memory and at most four tables (one that declares more is refused
when the build starts), and the Rust binary moves to wasmtime 36.

## The image plugin

The first-party image plugin is WebAssembly: it decodes PNG, JPEG, GIF and WebP, resizes with a fixed Lanczos-3 filter,
writes PNG, JPEG or lossless WebP, and writes a metadata file listing each variant's path, width, height and a ready
`srcset`. It is in the repository
([`plugins/image/image.wasm`](https://github.com/johnhenry/sitefile/tree/main/plugins/image)), not in the npm
package: copy the `.wasm` into your project and pin it.

```dockerfile
PLUGIN image FROM ./plugins/image.wasm INTEGRITY sha256:…
TRANSFORM ./photos/sky.jpg WITH image TO /img/ OPTIONS widths=400,800,1200 quality=80
TRANSFORM --include=*.jpg ./photos/ WITH image TO /img/ OPTIONS widths=400,800
```

## External tools: `TOOL` and `--allow-exec`

```dockerfile
TOOL ffmpeg
TRANSFORM WITH ffmpeg TO /intro.mp4 ARGS -f lavfi -i "color=c=black:s=1280x720:d=3" -fflags +bitexact -map_metadata -1 {output}
```

```sh
sitefile build --allow-exec ffmpeg                    # looked up on PATH
sitefile build --allow-exec ffmpeg=/opt/bin/ffmpeg    # or an absolute path
```

argv only (no shell), a fresh temporary directory per call for `{input}` and `{output}`, `{option.key}` for `OPTIONS`
values, and a scrubbed environment (`PATH=/usr/bin:/bin` only). The program itself is trusted code and is not
sandboxed: `--allow-exec` runs it with your privileges and the arguments the Sitefile chose. The resolved path is
printed when the build starts.

## Other examples

The repository's [`examples/fileable/`](https://github.com/johnhenry/sitefile/tree/main/examples/fileable) is a
JavaScript plugin that renders a [fileable](/fileable/) tree into the build and returns it as `{ files }`
([Family](/sitefile/family/#fileable--sitefile)).

Plugins load from local files only; plugins from URLs or npm packages are not supported yet.

The full rules are in the repository's [`docs/PLUGINS.md`](https://github.com/johnhenry/sitefile/blob/main/docs/PLUGINS.md).
