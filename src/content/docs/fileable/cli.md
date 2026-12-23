---
title: "CLI reference"
description: "The fileable command: build, watch, clean, eject, manifest, their options, template variables and exit codes."
sidebar:
  order: 3
---

```text
fileable build [template] [options]
fileable watch [template] [options]
fileable clean [dir] [options]
fileable eject <path> [options]
fileable manifest [dir] [--json]
fileable --version [--json]
```

| Command | What it does |
| --- | --- |
| `build` | Renders a template module's default export: a tree, or a function `(vars) => tree`. |
| `watch` | Builds, then rebuilds when a file in the project changes, until Ctrl-C. |
| `clean` | Removes exactly what a previous build wrote, as recorded in `.fileable-lock.json`, then the lock file. `[dir]` must be the directory `build` wrote into (its `--out-dir`), not a subfolder your tree created. |
| `eject` | Reads a real file or directory and prints the fileable TSX that would build it. |
| `manifest` | Prints the project manifest fileable would use. |

With no `template`, `build` and `watch` read the [project manifest](/fileable/machine-interface/#project-manifest).

## Templates

`.js`, `.ts` and `.mts` load as they are (Node strips the types). `.tsx` and `.jsx` need `typescript` 5.x/6.x or
`esbuild` installed in the template's project; with neither the CLI fails with `E_JSX_COMPILER`.

## Options

| Option | Meaning |
| --- | --- |
| `-o, --out-dir <dir>` | Where artifacts are written. Default for `build`: the template's directory. |
| `-c, --cwd <dir>` | Base for relative `src`/`from` paths (`build`). Default: the output directory. |
| `-p, --project <dir>` | Directory holding the manifest, when no template is given. Default `.`. |
| `--var <key[:type]=value>` | Pass a value to a template function (repeatable). |
| `--encode <loose\|zip\|wbn>` | Default `encode` for root `<Dir>`s that don't set one. |
| `--allow-exec` | Let the `cmd` attribute run shell commands. |
| `--strict` | Make a symlink-to-copy fallback an error. |
| `--no-cache` | Rebuild everything, ignoring the lock file. |
| `--lock-file <path>` | Where the lock file is. |
| `--max-decoded-bytes`, `--max-decoded-entries`, `--max-entry-bytes`, `--max-compression-ratio` | Limits for `<Dir src decode>`. Byte values take `K`, `M`, `G`. |
| `--dry-run` | Report what would happen without touching disk. |
| `--json` | One JSON event per line on stdout. See [Machine interface](/fileable/machine-interface/). |
| `--debounce <ms>` | `watch`: quiet time before a rebuild. Default 100. |
| `-v, --version`, `-h, --help` | |

### `--var`

A template can export a function instead of a tree:

```tsx
import { File } from "@johnhenry/fileable";

export default function template(vars: { name?: string } = {}) {
  return <File name="hello.txt">Hello, {vars.name ?? "world"}!</File>;
}
```

```sh
fileable build template.tsx --var name=Ada
```

The type is `string` (default), `number`, `boolean` or `json`, as in `--var count:number=3`. `--var draft` with no
value means `true`. `--var` with a template that isn't a function is ignored with a warning.

## `eject`

```sh
fileable eject dist                  # print the source
fileable eject dist --out dist.tsx   # write it to a file
```

| Option | Meaning |
| --- | --- |
| `--out <file>` | Write the generated source here. |
| `--content-mode <infer\|inline\|ref\|ask>` | Inline a file's content or reference it with `src=`. `infer` (default): text inlines, binary is referenced. |
| `--content <glob>=<inline\|ref>` | Force a mode for matching files (repeatable). |
| `--binary-mode <ref\|base64>` | How binary content is inlined. With `ref` (default), forcing `inline` on a binary file is an error. |
| `--copy-assets` | Copy referenced files into `assets/` next to `--out`. |

A referenced file's `src` is relative to the generated source file. If you build it into another directory, pass the
source's directory as `--cwd`.

File modes, and how a tree was authored (`linkTo`, `useCollection`), are not captured. Text with CRLF line endings
and names containing `&` entities don't round-trip exactly; see [Limitations](/fileable/limitations/).

## Exit codes

| Exit | Meaning |
| --- | --- |
| 0 | Success. |
| 1 | The build failed, or an internal error. |
| 2 | Bad command line, or a bad or missing manifest. |
| 3 | The template couldn't be loaded. |
| 5 | Node's permission model refused something. |

Errors are printed as `fileable: error E_CODE: message`. The codes are listed under
[Machine interface](/fileable/machine-interface/#error-codes-and-exit-codes).
