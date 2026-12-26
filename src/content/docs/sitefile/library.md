---
title: "Library"
description: "Run a sitefile build from JavaScript: build(), buildToDirectory(), their options and results, and handling errors."
sidebar:
  order: 6
---

`@johnhenry/sitefile` exports the engine the CLI uses. It needs Node 26 or later (the root entry imports `node:`
modules; [`./site-handler`](/sitefile/serve/#the-site-handler) does not).

```sh
npm install @johnhenry/sitefile
```

## `build()`: in memory

`build()` reads the Sitefile in `contextDir`, runs it and returns the result. It writes no output files; like the CLI,
it can write `Sitefile.lock` when a recipe has remote inputs.

```js
import { build } from '@johnhenry/sitefile';

const result = await build({ contextDir: './team-site', buildArgs: { TITLE: 'From code' } });

for (const [path, file] of result.output.entries()) console.log(path, file.bytes.length);
console.log(result.warnings);
```

`team-site` is the folder from the [tutorial](/sitefile/tutorial/).

| Option | What it does |
| --- | --- |
| `contextDir` | The build context (required) |
| `sitefile` | The recipe's path. Default: `Sitefile` in the context |
| `buildArgs` | `ARG` values, as `--build-arg` |
| `target` | Stop after a named stage, as `--target` |
| `lockfile` | A path, or `false` for none. Default: `Sitefile.lock` next to the Sitefile |
| `frozenLockfile`, `updateLock`, `strictPins` | As the CLI flags of the same names |
| `allowPlugin`, `allowAllPlugins`, `allowExec` | The permissions of `--allow-plugin`, `--allow-plugins` and `--allow-exec`. Nothing is allowed by default |
| `cacheDir` | Where to cache `TRANSFORM` results. Default: no cache |
| `fetchPolicy` | Network limits and permissions for remote imports |
| `secrets` | Secrets for `IMPORT … SECRET` |
| `onWarning`, `onNotice` | Callbacks for warnings and notices |

The result has:

| Field | What it is |
| --- | --- |
| `output` | The exported tree. `entries()` gives `[path, file]` pairs; `file.bytes` is the content |
| `tree` | The whole tree of the last stage |
| `plan` | The stages and operations that ran |
| `resources` | The resolved imports, by name |
| `warnings` | Warning messages |
| `lockfileWritten` | Whether `Sitefile.lock` changed |
| `tools`, `transformStats` | Allowed tools that were resolved; plugin and cache counts |

## `buildToDirectory()`: build and write

It takes the same options plus `outDir`, and `format`, `baseUrl` and `force`, as the CLI's `-o`, `--format`,
`--base-url` and `--force`. For `directory` `outDir` is a folder; for every archive format it is the file.

```js
import { buildToDirectory } from '@johnhenry/sitefile';

const out = await buildToDirectory({ contextDir: './team-site', outDir: './site.zip', format: 'zip', force: true });
console.log(out.format, out.outDir, out.bytes, out.fileDigest);
```

## `buildFromContext()`: without a file system

`@johnhenry/sitefile/build-core` (since 0.0.11) builds a recipe from files you pass in. It imports no `node:` module, so a
web page or a service worker can run the build.

```js
import { buildFromContext, ociImage } from '@johnhenry/sitefile/build-core';

const text = new TextEncoder();
const result = await buildFromContext({
  context: {
    Sitefile: text.encode('COPY ./index.html /\nEXPORT / AS directory\n'),
    'index.html': text.encode('<h1>hi</h1>'),
  },
});
for (const [path, file] of result.output.entries()) console.log(path, file.bytes.length); // /index.html 11

const image = await ociImage(result); // the image that --format oci writes
console.log(image.manifestDigest);
```

`buildArgs`, `target` and `sitefile` work as for `build()`. `IMPORT` reads files, directories and data from `context`. An `IMPORT`
from the network, `PLUGIN`, `TOOL` and an OCI `BASE` fail with `E_UNSUPPORTED`. So do `FROM <image>`,
`CHECKLINKS --external` and, in a browser, `PRECOMPRESS br`, unless you pass the hooks `fromImage`, `checkExternal` and
`brotli`.

## Errors

A failed build throws a `SitefileError` with a stable [`code`](/sitefile/errors/), a `detail` message, a `span`
(`{ file, line, column }`, when the error has a place) and `needs` (the permission that would allow it, when there is
one).

```js
import { build, isSitefileError } from '@johnhenry/sitefile';

try {
  await build({ contextDir: './site-with-a-plugin' });
} catch (e) {
  if (!isSitefileError(e)) throw e;
  console.log(e.code);    // E_UNSUPPORTED
  console.log(e.needs);   // { kind: 'plugin', name: 'upper', flag: '--allow-plugin' }
}
```

## Other exports

| Export | What it is |
| --- | --- |
| `parseSitefile`, `validate`, `parseProgram`, `plan`, `loadProgram`, `planBuild` | The stages before a build: parse, check, plan |
| `exportDirectory`, `extractArchive` | Write a tree to a folder; read an archive into a tree |
| `Tree`, `makeFile` | The in-memory file tree |
| `recipeNames`, `setRecipeNames`, `resolveRecipe`, `DEFAULT_RECIPE_NAMES` | Which file names count as a recipe |
| `DEFAULT_FETCH_POLICY`, `DEFAULT_ARCHIVE_LIMITS` | The default limits |
| `networkFromEnv`, `mergeNetwork`, `networkProblem`, `hostMatches` | Proxy, host list and strict mode settings |
| `BuildMemo`, `Profiler` | Reuse unchanged steps between builds; record a timing trace |
| `formatSpan`, `errorJson`, `needsPlugin`, `needsTool`, `needsHost`, `needsSecretHost` | Error helpers |
| `createSiteHandler`, `createSiteResponder` | [The site handler](/sitefile/serve/#the-site-handler) |

The types ship with the package.
