---
title: "Family"
description: "sitefile, fileable and packfile: which one to use, and every hand-off between them (directories, zips, Web Bundles), with what works today and the limits."
sidebar:
  order: 9
---

Three family packages produce or consume static file trees. None depends on another at runtime; they meet at file
formats.

| You want to… | Use |
| --- | --- |
| Build a site from pinned sources through a reproducible pipeline (stages, templates, plugins, checks, exports) | **sitefile** |
| Generate a tree of files from code, in JSX: scaffolding, codegen, append-only logs | **[fileable](/fileable/)** |
| Serve a built site from memory as a `(Request) => Response` handler, or pack a directory into one file | **[packfile](/packfile/)** |

sitefile also has a handler of its own, `createSiteHandler` ([Serving](/sitefile/serve/#the-site-handler)). It applies
`sitefile serve`'s routing (clean URLs, `_redirects`, `_headers`, `404.html`) to a tree of files; packfile's router
serves a files map or a Web Bundle's own exchanges.

## What works today

The npm releases on 2026-12-26 are `@johnhenry/sitefile` 0.0.11, `@johnhenry/fileable` 0.2.1 and
`@johnhenry/packfile` 0.2.2. Every row was built with both tools on 2026-11-07 against 0.0.0, 0.1.1 and 0.2.0. The
fixes that were waiting for a release then have all shipped, and the table below gives the version each one arrived
in, from the three changelogs and test suites. The rows between sitefile and packfile were run again by hand with
sitefile 0.0.10 and packfile 0.2.2; the fileable rows have not been run again with fileable 0.2.1. sitefile's
interop test still runs against packfile 0.2.0 and fileable 0.1.1.

| From | To | How | Status |
| --- | --- | --- | --- |
| fileable, loose output | sitefile | `COPY ./generated/ /` | Works |
| fileable, `encode="zip"` | sitefile | `IMPORT gen FROM ./site.zip AS tree`, then `COPY gen:/ /` | Works, same output as loose |
| fileable, `encode="wbn"` | sitefile | `IMPORT gen FROM ./site.wbn AS tree`, then `COPY gen:/ /` | Works since sitefile 0.0.4 ([sitefile#141](https://github.com/johnhenry/sitefile/issues/141)); 0.0.3 and earlier fail with `gzip content is not a tar archive` |
| fileable tree, rendered during a build | sitefile | a JavaScript `TRANSFORM` plugin calling fileable's in-memory `toFiles()` | An example in sitefile's repository (`examples/fileable/`; not part of the npm package). fileable is vendored into the plugin folder, and `cmd`, local `src=` and `env://` are refused in the sandbox |
| fileable, `encode="wbn"` | packfile | `fromArchive()`, `createRouter()` | Works; tested in fileable. Names with `#`, `?` or `%` need fileable 0.2.0 or later |
| sitefile, `EXPORT / AS wbn BASE <url>` | packfile | `fromWebBundle(buffer, { baseURL })`, then `createRouter()` | Works; tested in both repositories |
| sitefile, `EXPORT / AS wbn BASE <url> COMPRESSION gzip` | packfile `fromArchive()` | `fromArchive(buffer)`, or `fromArchive(buffer, { baseURL })` | Works with sitefile 0.0.1 or later ([sitefile#143](https://github.com/johnhenry/sitefile/issues/143)) and packfile 0.2.1 or later ([packfile#18](https://github.com/johnhenry/packfile/issues/18)). packfile 0.2.2 also reads the plain `.wbn` this way |
| sitefile `HEADER` / `REDIRECT` | packfile `createWebBundleRouter()` (from `@johnhenry/packfile/web-bundle`) | `createWebBundleRouter(new wbn.Bundle(bytes), { baseURL })` | Works since sitefile 0.0.1: each response carries its HEADER values, and exact-path 301/302/303/307/308 REDIRECTs are 3xx responses with `location` ([sitefile#144](https://github.com/johnhenry/sitefile/issues/144)). Splats, `200` rewrites and `404` rules stay in `/_redirects` only |
| packfile `toArchive()` | sitefile | `IMPORT … AS tree` | Works since sitefile 0.0.4 ([sitefile#141](https://github.com/johnhenry/sitefile/issues/141)); tested in sitefile |

## fileable → sitefile

```dockerfile
COPY ./generated/ /
```

```dockerfile
IMPORT gen FROM ./generated/site.zip AS tree
COPY gen:/ /
```

fileable's `encode="wbn"` writes gzip around a Web Bundle. Since sitefile 0.0.4, `IMPORT … AS tree` reads it like a
plain `.wbn`; before that it failed with `E_TYPE` ("gzip content is not a tar archive").

To render a fileable tree inside a build instead, without a directory or zip in between, see the plugin example in
sitefile's repository, [`examples/fileable/`](https://github.com/johnhenry/sitefile/tree/main/examples/fileable) (it
is an example, not part of the npm package). fileable's `cmd` attribute, local `src=` paths and `env://` fail there
with `E_PLUGIN`, since a plugin cannot start processes, read outside its folder or see the environment.

## sitefile → packfile

`EXPORT / AS wbn BASE https://site.example/` writes a plain b2 Web Bundle. packfile reads it back into exactly the
exported files and serves it:

```js
import { readFile } from 'node:fs/promises';
import { createRouter } from '@johnhenry/packfile';
import { fromWebBundle } from '@johnhenry/packfile/web-bundle';

const files = fromWebBundle(await readFile('site.wbn'), { baseURL: 'https://site.example/' });
const handler = createRouter(files);   // (Request | path) => Promise<Response>
```

- **The `baseURL` must be the `BASE` you exported with.** Entries under any other origin are skipped, so the wrong base
  reads back as an empty map, without an error. Since packfile 0.2.1, `onSkip({ url, reason })` is called for each
  entry left out.
- **Non-ASCII paths need packfile 0.2.2.** In 0.2.1 and earlier, `handler(new Request('https://site.example/docs/ünï/page.html'))`
  returns 404 because the pathname isn't percent-decoded; a path string (`handler('/docs/ünï/page.html')`) works in
  every version ([packfile#20](https://github.com/johnhenry/packfile/issues/20)).
- **The bundle's entry at the bare base URL is skipped.** sitefile stores the index page there as well as at
  `/index.html`; read it as `index.html`.
- **`HEADER` and `REDIRECT` rules need `createWebBundleRouter()`.** Since sitefile 0.0.1 the bundle's responses carry
  the HEADER values and exact-path REDIRECTs, which `createWebBundleRouter(new wbn.Bundle(bytes), { baseURL })`,
  imported from `@johnhenry/packfile/web-bundle`, serves (`wbn` is the npm package packfile uses).
  `createRouter()` serves a files map, so it answers with the files only, `/_headers` and `/_redirects`
  among them as ordinary files. Splat rules, `200` rewrites and `404` rules are only in `/_redirects`, for a host that
  reads it.

packfile's own archive format (`toArchive()` / `fromArchive()`) is gzip around the same kind of bundle, under the fixed
base URL `https://packfile.invalid/`. sitefile writes that gzip itself with `EXPORT / AS wbn BASE <url> COMPRESSION
gzip` (or `-o site.wbn.gz`), and since packfile 0.2.1 `fromArchive()` accepts `{ baseURL }` or, without it, uses the
origin of the bundle's primary URL. sitefile writes a primary URL only when the site has `/index.html`, and the derived
base is the origin (`https://site.example/`), so a `BASE` with a path such as `https://site.example/blog/` gives keys
like `blog/index.html` unless you pass that `baseURL`. With packfile 0.2.0, only a bundle exported with
`BASE https://packfile.invalid/` reads back; any other reads back as an empty map.

sitefile's `test/packfile-interop.test.ts` covers the files and bytes, a served page with its MIME type, a 404, the
gzip export, the baked-in headers and redirects, and importing a `toArchive()` bundle; packfile is a development
dependency of sitefile for that test only. packfile's `test/sitefile-fixture.test.mjs` reads a bundle written by the
published sitefile 0.0.0.

## fileable → packfile

fileable's `encode="wbn"` output is packfile's archive format, so `fromArchive()` and `createRouter()` read it directly.
Limits:

- With fileable 0.1.1 and earlier, a file name containing `#` makes the `wbn` render throw, and names with `?` or `%`
  are dropped when packfile reads the archive. fileable 0.2.0 percent-encodes each path segment as packfile does
  ([fileable#20](https://github.com/johnhenry/fileable/issues/20)).
- An empty `<Dir>` isn't kept: a Web Bundle has no directory entries.
- `createRouter()` works out `Content-Type` from its own MIME table rather than the one fileable wrote; they agree on
  the common extensions.

For fileable trees served without writing anything to disk, see [servable's mount](/servable/mounting-fileable/).
