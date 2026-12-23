---
title: "sitefile"
description: "A Docker-inspired static site builder: compose pinned local, remote and Git sources through stages, templates and sandboxed plugins, and export a directory, an archive, a Web Bundle or an OCI image. No container runtime, no shell, no runtime dependencies."
sidebar:
  order: 0
---

**`@johnhenry/sitefile`** builds static sites the way a Dockerfile builds images. A `Sitefile` is a list of
instructions: `IMPORT` names a resource (a folder, a file, a URL, a Git repository, an archive, Markdown posts, YAML or
CSV data), `COPY` and `RENDER` place things in an immutable file tree, `TRANSFORM` runs a plugin, and `EXPORT` writes
the result as a directory, a zip, tar or tar.gz, a Web Bundle (plain, gzipped or signed), an OCI image, or one of
several single-file formats ([Export formats](/sitefile/cli/#export-formats)). There is no container runtime and no
shell, and the npm package has no runtime dependencies.

```
# Sitefile
ARG TITLE = "Hello"
COPY ./public/ /
RENDER --escape=html ./templates/index.html TO /index.html
EXPORT / AS directory
```

```sh
sitefile build . --build-arg TITLE="My site"     # writes ./dist/
```

These pages describe `@johnhenry/sitefile` 0.0.10 (2026-12-04), the current npm release. A feature that is merged
but not published yet is marked "on main, in the next release".

## Traps

Read these before the reference. Each one is a deliberate rule that a first build runs into.

- **Values are not HTML-escaped unless you ask.** `RENDER` substitutes `${NAME}` as written. Add `--escape=html` to every
  `RENDER` that writes HTML; then `${x|raw}` is the one way to insert markup (rendered Markdown, say).
- **JavaScript plugins don't run until you name them.** A `PLUGIN … FROM ./x.mjs` line stops the build with
  `E_UNSUPPORTED` and the exact flag to add: `--allow-plugin x`. A Sitefile cannot allow its own plugins, and there is
  no config file or environment variable for it. Import-free WebAssembly plugins need no flag. External programs
  (`TOOL`) need `--allow-exec`. See [Plugins](/sitefile/plugins/).
- **`INTEGRITY` on a JavaScript plugin pins its whole folder.** Since 0.0.3 the digest covers every file the plugin
  can read, not just the module. A pin written for 0.0.2 or earlier fails with `E_INTEGRITY`; the error gives the
  digest to use.
- **Writing different content to an existing path fails.** Two instructions that write different bytes to one path stop
  the build unless the second has `--overwrite`. Paths that differ only in case (`/A.html`, `/a.html`) always fail, so a
  build gives the same files on macOS, Windows and Linux.
- **The first build of a remote URL locks it.** An unpinned URL is recorded in `Sitefile.lock` (sha256 and size). If the
  content changes, later builds fail with `E_LOCK_MISMATCH` until you rerun with `--update-lock`. Commit the lockfile;
  in CI use `--frozen-lockfile --strict-pins`.
- **Remote means public HTTPS.** Plain `http:` and private or loopback addresses are refused, on the first request and
  on every redirect, unless you pass `--allow-http` / `--allow-private-network`.
- **`EXPORT` comes last, and a Web Bundle needs a base URL.** `EXPORT / AS wbn` needs `BASE https://…` (or
  `--base-url`), because every file in a bundle is stored under an absolute URL.
- **sitefile's `.wbn` is a plain Web Bundle unless you ask for gzip.** The rest of the family gzips theirs.
  `EXPORT … AS wbn COMPRESSION gzip` (or `-o site.wbn.gz`) writes that form, and `IMPORT … AS tree` reads both
  (see [Family](/sitefile/family/)). On any format other than `wbn`, `oci` and `warc`, `COMPRESSION` is a validation
  error.
- **`sitefile serve` answers only local names.** A request whose `Host` is not `localhost`, `*.localhost` or an IP
  address gets `403`, so a tunnel or a custom host name needs `--allowed-host <name>`. See
  [Serving](/sitefile/serve/).
- **The npm package is the TypeScript implementation.** The Rust binary is faster and is the only one with the editor
  language server (`sitefile lsp`). It is a separate download from the project's GitHub Releases, not part of the npm
  package ([Install](#install)). Both produce byte-identical output.

## Install

```sh
npm install -g @johnhenry/sitefile
npx @johnhenry/sitefile build .        # or without installing
```

Node 26 or later (`engines`). No runtime dependencies.

**Prebuilt Rust binaries.** Each [GitHub Release](https://github.com/johnhenry/sitefile/releases) from v0.0.6 on
carries `sitefile-<version>-<target>.tar.gz` for macOS (arm64, x86_64) and Linux (x86_64, arm64; glibc), the VS Code
extension as a `.vsix`, and `SHA256SUMS`; from v0.0.7 on also a Windows x86_64 zip. The macOS binaries are not signed
or notarized, and on Windows detached servers (`serve -d`) are not supported. From source:
`cargo install --locked --path rust` in a clone (a stable Rust toolchain and a C compiler).

**Provenance:** a new package. sitefile was never published to npm under any name, and `0.0.0` (2026-11-06) was its
first version. Under npm's caret rules `^0.0.10` matches only `0.0.10`, so pin exactly until a deliberate `0.1.0`, and
read the [changelog](https://github.com/johnhenry/sitefile/blob/main/CHANGELOG.md) before moving: 0.0.x releases have
changed output bytes (every zip export in 0.0.3, attestations in 0.0.6) and one pin format (JavaScript plugin
`INTEGRITY` in 0.0.3).

## Quick start

A blog from Markdown posts with frontmatter, paginated, with tag pages, a feed, a sitemap, fingerprinted CSS and a link
check:

```
ARG SITE_URL = "https://blog.example.com"
ARG DRAFTS: boolean = false
IMPORT posts FROM ./posts AS markdown SORT BY date DESC SCHEMA ./post.schema.yaml DRAFTS ${DRAFTS}
COPY ./public/ /
RENDER --escape=html ./templates/index.html TO /page/${page.number}/index.html FOR page IN posts PAGE 10 FIRST /index.html
RENDER --escape=html ./templates/post.html TO /posts/${post.slug}/index.html FOR post IN posts
RENDER --escape=html ./templates/tag.html TO /tags/${tag.key}/index.html FOR tag IN posts BY tags
FEED posts BASE ${SITE_URL} LINK /posts/${item.slug}/index.html TITLE "Field Notes"
SITEMAP BASE ${SITE_URL}
FINGERPRINT /style.css MANIFEST /asset-manifest.json
CHECKLINKS
EXPORT / AS directory
```

```sh
sitefile build .                       # ./dist/
sitefile build . --build-arg DRAFTS=true -o preview
sitefile serve --watch .               # build in memory, serve on 127.0.0.1, live reload
```

## Library

The package is also the engine the CLI uses. It has two entry points in 0.0.10, both with types:

| Import | What it is | Runs in |
| --- | --- | --- |
| `@johnhenry/sitefile` | The language (`parseSitefile`, `validate`, `parseProgram`, `plan`), the build (`build`, `buildToDirectory`, `planBuild`, `loadProgram`, `exportDirectory`, `Tree`, `extractArchive`), the recipe name list (`setRecipeNames`, `resolveRecipe`), network settings, errors (`SitefileError`, `isSitefileError`, `errorJson`) and the site handler | Node 26 or later: it imports `node:` built-ins |
| `@johnhenry/sitefile/site-handler` | `createSiteHandler` and `createSiteResponder`: what `sitefile serve` answers, as a `(Request) => Promise<Response>` ([Serving](/sitefile/serve/#the-site-handler)). Since 0.0.8 | Anywhere with `Request` and `Response`: no `node:` module and no `Buffer` in its module graph |

On main, in the next release: a third entry, `@johnhenry/sitefile/build-core`. `buildFromContext({ context, … })`
builds a recipe from files the host passes in, and `ociImage()` packs the result as the image `--format oci` writes,
with no `node:` module in its graph, so a web page or a service worker can run the build. Without a host hook, and
for `IMPORT`, `PLUGIN`, `TOOL` and an OCI `BASE`, it fails with `E_UNSUPPORTED`; it never runs a plugin.

## Where it fits

sitefile is the build orchestrator among the family's static tools. It runs the pipeline; its siblings write file trees
in code and serve the result, and they meet at file formats rather than imports:

- **[fileable](/fileable/)** writes trees in JSX (scaffolding, codegen). Its output directory, zip or `.wbn` is a
  sitefile input.
- **[packfile](/packfile/)** reads and serves Web Bundles. It reads sitefile's `EXPORT … AS wbn` output back into the
  exported files and serves it as a `(Request) => Response` handler.

[Family](/sitefile/family/) has the details and a decision guide.

## In this section

- [The language](/sitefile/language/): every instruction, templates, stages, data imports
- [Command line](/sitefile/cli/): build, validate, graph and why, bake, watch, images and registries, export formats
- [Serving](/sitefile/serve/): `sitefile serve`, detached servers, buckets, servers files and Compose files, the site
  handler
- [Plugins](/sitefile/plugins/): JavaScript and WebAssembly renderers, the sandbox, external tools
- [Security model](/sitefile/security/): what a build of someone else's Sitefile can and cannot do
- [Family](/sitefile/family/): sitefile, fileable and packfile together
- [sitefile and Docker](/sitefile/docker/): site images Docker runs, Dockerfile stages, shared registries and
  credentials, the BuildKit frontend
