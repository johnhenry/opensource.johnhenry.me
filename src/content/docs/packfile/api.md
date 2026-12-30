---
title: "API"
description: "fromDirectory, toArchive, fromArchive, fromFiles, createRouter, hashing, HTTP caching middleware, the hardened browser reader, security, limitations, and the full exports table."
sidebar:
  order: 1
---

```js
import {
  fromDirectory, fromDirectoryLazy, fromArchive, toArchive,
  createRouter, hashBuffer, hashStream,
  compileDirectory, decompileDirectory,
  fromFiles, toFiles,
  PackfileError, InvalidPathError, ArchiveLimitError, InvalidArchiveError
} from '@johnhenry/packfile';
```

## `fromDirectory(path, options?)`

Reads all files from a directory into a `Map<string, { data, size, hash }>`.

```js
const files = await fromDirectory('./static');
```

Symlinks are resolved and checked: a symlink pointing outside the archived
directory's root is rejected (no accidental packaging of e.g.
`/etc/passwd`), and a self-referential symlink cycle is detected rather than
recursed into unboundedly.

**Options:**

- `ignorePatterns`: regular expression strings, tested against each relative
  path (`/`-separated). A match on a directory skips the whole directory.
- `maxFileSize`: files larger than this many bytes are left out, without a
  warning.

```js
const files = await fromDirectory('./static', {
  ignorePatterns: ['^node_modules', '\\.map$'],
  maxFileSize: 5 * 1024 * 1024,
});
```

## `fromDirectoryLazy(path, options?)`

Returns a `LazyFileMap` that reads files on demand (useful for development).

```js
const files = await fromDirectoryLazy('./static');
const entry = await files.get('index.html'); // reads from disk
```

It takes `ignorePatterns` only. A `LazyFileMap` works with `createRouter()`,
but not with `toArchive()`, which needs a `Map` from `fromDirectory()`,
`fromArchive()` or `fromFiles()`.

## `toArchive(map, options?)`

Serializes a file `Map` to a compressed archive buffer —
`gzip(application/webbundle)`, via the real `wbn` package.

```js
const buffer = await toArchive(files);
```

**Options:**

- `compress` (default `true`; `compressed` is an alias). With `false` the
  result is a plain Web Bundle.
- `compressionLevel` (default `6`).

It resolves to a `Buffer`. Entries are written sorted by path, so the same
files give the same bytes whatever order the `Map` was built in. Compressed
bytes are only guaranteed stable for the same zlib; `compress: false` output
is stable everywhere.

## `fromArchive(buffer, options?)`

Deserializes an archive back to a file `Map`. This is the reader for local,
trusted archives: it applies **no size limits**. For input from someone else,
use the [`./browser` reader](#reading-untrusted-archives), which also runs in
Node.

```js
const files = await fromArchive(buffer);
```

**Options:**

- `compressed` (default `"auto"`; `compress` is an alias): `"auto"` gunzips
  when the bytes start with the gzip magic bytes and otherwise reads a plain
  Web Bundle. `true` or `false` forces one.
- `baseURL`: the absolute URL each entry's URL is made relative to. By default
  it is the root of the bundle's primary URL, or `https://packfile.invalid/`
  (what `toArchive()` writes) when the bundle has none.
- `onSkip({ url, reason })`: called for each entry that is left out. Throw
  from it to abort.

```js
const files = await fromArchive(buffer, {
  baseURL: 'https://example.com/',
  onSkip: ({ url, reason }) => console.warn(`skipped ${url}: ${reason}`),
});
```

Entries outside `baseURL` or with an unsafe path (path traversal, an absolute
path, a key that normalizes to the archive root) are skipped. Without
`onSkip` nothing reports them, so an archive whose base does not match reads
back as an empty map.

## `fromFiles(files)` / `toFiles(map, options?)`

Convert between a plain `{ path: string | Uint8Array }` object and the `Map`
the rest of packfile uses. Both are exported from `.` and `./browser`.

```js
const map = await fromFiles({ 'index.html': '<h1>hi</h1>', 'logo.png': pngBytes });
const archive = await toArchive(map);
const files = toFiles(await fromArchive(archive), { decodeText: true });
```

`fromFiles()` is async (it hashes each file). Strings are encoded as UTF-8. An
unsafe path such as `../x.txt` or `/x.txt` throws `InvalidPathError`.
`toFiles()` returns bytes unless you pass `decodeText: true` (text, JSON,
JavaScript and XML types that are valid UTF-8 come back as strings) or a
`(path) => boolean` to pick the entries yourself.

## `createRouter(files, options?)`

Returns a `(input, ctx?) => Promise<Response>` handler that serves files,
where `input` is a `Request` or a path string. The handler is also available
as `handler.fetch`. It sets `Content-Type`, `Content-Length`, `Cache-Control`
and `ETag`, and works with both `Map` and `LazyFileMap`.

**Options:**

- `alias`: object mapping paths (e.g. `{ "/": "index.html" }`)
- `tryExtensions`: suffixes to append when the path is not found. `".html"`
  lets `/about` find `about.html`; `"index.html"` lets `/docs/` find
  `docs/index.html` (but not `/docs`).
- `fallback`: handler called for unmatched paths, and for methods other than
  `GET` and `HEAD`
- `cacheControl` (default `"max-age=3600"`)
- `mimeTypes`: extra or replacement types, keyed by extension without the dot
  (`{ txt: "text/plain; charset=utf-8" }`)

```js
const handler = createRouter(files, {
  alias: { "/": "index.html" },
  tryExtensions: [".html"],
});

const response = await handler(new Request("http://localhost/"));
```

**Behaviour:**

- Only `GET` and `HEAD` are served. Without a `fallback`, other methods get
  `405`.
- A `Request`'s pathname is percent-decoded before lookup, and `alias` keys
  match the decoded path. A path that decoding would make unsafe or ambiguous
  (`%2F`, a backslash, control characters, a `.` or `..` segment, a broken `%`
  escape) is treated as not found. A string input is used as given.
- A request whose `If-None-Match` names the file's `ETag`, alone, in a list or as a
  weak tag, or is `*`, gets `304`.

Content-Type lookup uses `Object.hasOwn()` rather than plain-object property
access, so a file named e.g. `report.constructor` or `image.__proto__`
resolves to `undefined` rather than an inherited `Object.prototype`
property.

## `hashBuffer(buffer)` / `hashStream(stream)`

SHA-256 hashing utilities, used for both content identity and ETags. Returns
a hex digest string.

```js
const hash = hashBuffer(myBuffer);        // sync
const hash2 = await hashStream(myStream); // async
```

## `compileDirectory(path, options?)` / `decompileDirectory(data, outputPath)`

Convenience wrappers: `fromDirectory → toArchive` and
`fromArchive → writeFile`.

```js
const compiled = await compileDirectory('./static');
await decompileDirectory(compiled, './output');
```

## HTTP caching middleware

```js
import { withCache } from '@johnhenry/packfile/cache';
```

Wraps any `(Request) => Response` handler with automatic ETag generation
and `304 Not Modified` negotiation:

```js
const cachedHandler = withCache(myHandler, {
  cacheControl: 'public, max-age=3600', // default
  weak: false,                           // use strong ETags (default)
});
```

Uses SHA-256 hashing — the same as file ETags — for consistent cache keys.
It only touches `200` responses to `GET` and `HEAD`, and leaves a response
that already has an `ETag` alone. A `HEAD` response without a body gets
`Cache-Control` only: there is nothing to hash. If clients need an `ETag` there,
let your handler set the one of the `GET` body.

## Browser usage

```js
import { fromFiles, toFiles, fromArchive, toArchive, createRouter } from '@johnhenry/packfile/browser';
```

The browser entry provides `fromFiles`, `toFiles`, `fromArchive`, `toArchive`,
`createRouter`, the error classes and `DEFAULT_LIMITS`, using the `wbn` package
directly (no Node APIs) and Web Crypto for hashing. The wire format is the same
as the Node entry's, so an archive built by one is readable by the other.

```js
const archive = await fetch('/app.wbn').then(r => r.arrayBuffer());
const files = await fromArchive(archive);
const router = createRouter(files);
```

Two differences from the Node entry: `toArchive()` resolves to a plain
`Uint8Array` and has no `compressionLevel`, and `fromArchive()` is hardened.

## Reading untrusted archives

`fromArchive()` from `./browser` is the one to use on a `.wbn` file from a
stranger. It works in Node too.

```js
import { fromArchive, ArchiveLimitError, PackfileError } from '@johnhenry/packfile/browser';

try {
  const files = await fromArchive(buffer, {
    maxEntries: 100,
    maxTotalSize: 10 * 1024 * 1024,
  });
} catch (error) {
  if (error instanceof ArchiveLimitError) console.error(error.limit, error.max);
  else if (error instanceof PackfileError) console.error(error.code);
  else throw error;
}
```

| Option | Default | Effect |
|--------|---------|--------|
| `maxEntries` | `10_000` | more entries throws `ArchiveLimitError` (`limit: "entries"`) |
| `maxTotalSize` | 256 MiB | decompression stops once output passes this and throws `ArchiveLimitError` (`limit: "totalSize"`) |
| `unsafePaths` | `"throw"` | `"throw"` raises `InvalidPathError`; `"skip"` drops the entry |
| `onSkip` | none | with `"skip"`, called as `onSkip({ url, reason })` |
| `baseURL` | as in the Node reader | an entry outside it is unsafe (`reason: "outside-base"`) |
| `compressed` | `"auto"` | as in the Node reader |

Input that is not a gzip stream or a Web Bundle throws `InvalidArchiveError`.
All of these errors extend `PackfileError` and have a stable `code`:
`ERR_PACKFILE_INVALID_PATH`, `ERR_PACKFILE_LIMIT` or
`ERR_PACKFILE_INVALID_ARCHIVE`.

## Security

- The Node `fromArchive()`, `decompileDirectory()` and the CLI's `decompress`
  and `serve` have no size limits. Use them on archives you trust.
- `createRouter()` only serves what is in the file map it was given.
- Hardened reading does not make the content safe.
  [`createBlobPreview()`](/packfile/blob-preview/) does not sandbox or sanitize
  what it renders; it is for your own content.
- A `fallback` handler that reads the filesystem or network from the request
  path has to validate that path itself.

## Limitations

- An archive is built and read whole, in memory.
- Empty directories are not kept.
- `toArchive()` does not take the `LazyFileMap` from `fromDirectoryLazy()`.

## Direct imports

```js
import { hashBuffer, hashStream } from '@johnhenry/packfile/hash';
import { compressObject, deCompressObject, DEFAULT_COMPRESSION_LEVEL } from '@johnhenry/packfile/compression';
```

## Exports

| Export | File | Description |
|--------|------|-------------|
| `.` | `index.mjs` | Full Node API: everything imported at the top of this page |
| `./browser` | `browser.mjs` | `fromArchive` (hardened), `toArchive`, `fromFiles`, `toFiles`, `createRouter`, error classes, `DEFAULT_LIMITS` |
| `./build` | `lib/build.mjs` | `exportFiles`, `exportBuild`; see [Build export](/packfile/build/) |
| `./build-node` | `lib/build-node.mjs` | `exportDirectory` |
| `./vite` | `lib/vite.mjs` | Vite plugin |
| `./rollup` | `lib/rollup.mjs` | Rollup/Rolldown plugin |
| `./cache` | `cache.mjs` | `withCache`, HTTP caching middleware |
| `./hash` | `lib/hash.mjs` | `hashBuffer`, `hashStream` |
| `./compression` | `lib/compression.mjs` | `compressObject`, `deCompressObject`, `DEFAULT_COMPRESSION_LEVEL` |
| `./compat` | `compat.mjs` | `compileDirectory`, `decompileDirectory` |
| `./blob-preview` | `lib/blob-preview.mjs` | `createBlobPreview`; see [Blob preview](/packfile/blob-preview/) |
| `./web-bundle` | `lib/web-bundle.mjs` | `toWebBundle`, `fromWebBundle`, `createWebBundleRouter`; see [Web Bundle / IWA primitives](/packfile/web-bundle/) |
