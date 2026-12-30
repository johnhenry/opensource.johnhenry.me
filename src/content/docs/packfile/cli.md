---
title: "CLI"
description: "compress, decompress, serve, and export — the packfile command line."
sidebar:
  order: 2
---

## Compress a folder

```sh
npx @johnhenry/packfile compress <path-to-folder> <path-to-file> [compression-level]
```

Compresses the contents of `<path-to-folder>` and saves the compressed
archive to `<path-to-file>`. The compression level is 0 to 9 (default 6).

## Decompress a file

```sh
npx @johnhenry/packfile decompress <path-to-file> <path-to-folder>
```

Decompresses the contents of `<path-to-file>` and saves the decompressed
files to `<path-to-folder>`.

## Serve a compiled file

```sh
npx @johnhenry/packfile serve <path-to-file> [port]
```

Serves the compiled file at `<path-to-file>` on `[port]` (default `3000`).
A path that ends in `/` serves the `index.html` of that directory, and `/docs`
redirects to `/docs/` when `docs/index.html` exists. Methods other than `GET` and
`HEAD` get a 405.

`serve` and `decompress` read either packfile's gzip-wrapped archive or a
plain Web Bundle, such as the output of [sitefile](/sitefile/)'s
`EXPORT … AS wbn`. A plain bundle is read against the origin of its primary
URL, so a bundle with no primary URL and a base other than
`https://packfile.invalid/` reads back empty. Neither command limits the size
of what it reads; use them on archives you trust.

## Export a build

```sh
npx @johnhenry/packfile export <build-directory> <output.wbn>
```

Archives an already-built directory. See [Build export](/packfile/build/).

## Examples

```sh
npx @johnhenry/packfile compress ./static ./compiled.wbn
npx @johnhenry/packfile decompress ./compiled.wbn ./decompressed
npx @johnhenry/packfile serve ./compiled.wbn 8080
npx @johnhenry/packfile export ./dist ./app.wbn
```
