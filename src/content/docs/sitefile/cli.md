---
title: "Command line"
description: "sitefile build, validate, inspect, graph and why, hosts, vendor and outdated, bake, watch mode, profiling, images and registries, the export formats, manifests, network settings and the language server."
sidebar:
  order: 3
---

```text
sitefile build [context] [-f Sitefile] [-o dist] [--format <format>] [--base-url URL] [--compression gzip|none]
               [--build-arg K=V | --build-arg K] [--build-arg-file vars.json|.yaml|.env] [--force]
               [--frozen-lockfile | --update-lock] [--strict-pins] [--strict-paths] [--lossy]
               [--allow-http] [--allow-private-network] [--allow-hardlinks]
               [--allow-exec name[=/abs/path]] [--allow-plugin name] [--allow-plugins]
               [--no-cache] [--cache-from ref] [--cache-to ref] [--watch] [--target stage] [--profile trace.json]
               [-t name[:tag]] [--platform os/arch[,os/arch…]] [--manifest file]
sitefile validate [context] [--json] [--target stage] [--lint-disable rule[,rule…]]
sitefile inspect  [context] [--json] [--target stage]
sitefile graph    [context] [--json | --dot]
sitefile why <path> [context] [--json]
sitefile hosts    [context] [--json]
sitefile vendor   [context] [--vendor-dir vendor/sitefile]
sitefile outdated [context] [--json]
sitefile import-config <file> [--json]
sitefile bake [targets...] [-f sitefile.bake.yaml] [--print [--json]] [-j n]
sitefile verify <dir|archive|image> --manifest <file> [--json]
sitefile diff <a> <b> [--json] [--exit-code]
```

`context` defaults to `.`; it can also be a Git URL (`sitefile build https://host/repo.git#ref:dir`), which `build`,
`validate`, `inspect`, `graph` and `why` accept. `sitefile --help` lists the options of `build`, `validate`, `inspect`,
`graph` and `why` (`<command> --help` on those five prints the same list); the other commands, `serve`, `bake`, `push` and
`cache` among them, print their own with `--help`. Exit codes: `0` success, `1` an error (`error[E_CODE]: message`,
[Error codes](/sitefile/errors/)), `2` a usage error. With `--json`, a failed command also prints
`{"error": {code, message, span, needs}}` on stdout.

The repository's [`docs/CLI.md`](https://github.com/johnhenry/sitefile/blob/main/docs/CLI.md) is the full reference.

Serving (`serve`, `servers`, `bucket`, `up`, `down`, `ps`) has its own page: [Serving](/sitefile/serve/).

**Which file is the recipe.** Without `-f`, it is the file named `Sitefile` in the context. Since 0.0.8 the name is
the first existing one of a list: `SITEFILE_RECIPE_NAMES=Site.recipe,Sitefile` (comma-separated) changes it for a CLI
run, and a program that embeds the library calls `setRecipeNames()`. `IMPORT … AS sitefile` and the language server
use the same list. The lockfile is always `Sitefile.lock`.

## Understanding a build

- `validate` parses and type-checks without building (and never runs plugins). It also prints lint warnings
  ([The language](/sitefile/language/#checks)). `validate --json` prints the plan, including `exportAs` (the EXPORT's
  format, `BASE`, `AT` and signing key id).
- `inspect` builds in memory and prints the plan and outputs.
- `graph` prints the dependency graph of imports, stages and operations (`--dot` for Graphviz).
- `why <path>` names the instructions that wrote an exported file, and what overwrote it.
- `hosts` lists the hosts a build would contact (remote imports, `FROM image` registries, the `BASE` registry) and
  whether the network settings allow each. Nothing is fetched.
- `outdated` compares remote imports and `BASE` images with their pins, read-only.
- `import-config` translates `netlify.toml`, `vercel.json`, `firebase.json`, `staticwebapp.config.json`,
  `wrangler.toml`/`.json` and an `.htaccess` subset into the `_redirects` and `_headers` that `sitefile serve`
  understands. What has no such form is listed as unsupported, never half translated.
- `diff <a> <b>` lists files added, removed and changed between two images, directories or archives, and the
  `_redirects`/`_headers` rules added and removed.
- `--target <stage>` stops after a named stage and exports its whole tree, without the `EXPORT` path or
  `_redirects`/`_headers`.
- `--profile trace.json` writes a Chrome trace (open it in ui.perfetto.dev): parsing, each import, stage, operation and
  plugin call, with cache hits and misses.

## More options

| Option | Commands | What it does |
| --- | --- | --- |
| `--no-lockfile` | `build`, `outdated`, `bake`, `serve --watch` | Neither reads nor writes `Sitefile.lock` |
| `--timeout <ms>`, `--max-download-bytes <n>` | `build`, `outdated`, `bake` | Limits per remote resource (30000 ms, 50 MiB) |
| `--oci-root <path>` | `build` | The folder of the files in an OCI image layer (default `/srv/www`; overrides `EXPORT … AT`) |
| `--oci-compression gzip\|none` | `build` | The same as `--compression`, for `oci` only |
| `--insecure-registry <host[:port]>` | `build`, `push`, `pull`, `bake`, `outdated` | Plain HTTP to this registry (`localhost` always may) |
| `--username <name>` with `--password-stdin` | `push`, `pull` | Registry credentials from stdin, instead of the Docker config |
| `-j`, `--jobs <n>` | `bake` | Builds to run at once (default 4) |
| `--digests` | `images` | Adds the full image ID column |
| `--no-rewrite-base` | `serve --watch` | Leaves production URLs in served pages as they are |
| `--max-bytes <n>` | `serve bucket:<name>` | The most a bucket may hold in memory (default 2 GiB) |
| `--older-than <days>`, `--max-size <size>` | `cache prune` | What to delete: by age, or down to a size |
| `--format <name>`, `--redirects`, `--headers` | `import-config` | The input format (`netlify`, `vercel`, `firebase`, `azure`, `wrangler`, `htaccess`) when the file name does not say; print one of the two outputs only |

## Variants: `sitefile bake`

Several variants of a site (locales, staging and production) from one `sitefile.bake.yaml`:

```yaml
groups:
  default: [site]
targets:
  site:
    matrix:
      locale: [en, fr]
      env: [staging, production]
    arg-files: ["env/${env}.env"]
    args: {LOCALE: "${locale}"}
    output: dist/${env}/${locale}
```

`sitefile bake` builds the four combinations, up to four at a time, sharing the plugin cache. Every target runs even
when one fails; overlapping outputs are refused before anything is built. Targets also take `context`, `file`,
`target` (a stage), `format`, `tags` and `inherits`.

## Watch mode

```sh
sitefile build --watch .     # rebuild dist/ when the context, Sitefile or a --build-arg-file changes
sitefile serve --watch .     # build in memory, serve on 127.0.0.1, reload open pages after each rebuild
```

Rebuilds are debounced (100 ms) and incremental, and a failed rebuild keeps the last good output. The live-reload
script is added only to responses of `serve --watch` (or `serve --reload`), never to exports. `--poll` (and
`--poll-interval <ms>`) polls instead of using file system events, for network shares, Docker bind mounts and WSL.
What `serve --watch` does in the browser is in [Serving](/sitefile/serve/#live-reload).

## Images and registries

Builds can be kept in a local image store, a standard OCI image layout in `$SITEFILE_HOME` (default `~/.sitefile`). The
image ID is the manifest digest, so identical output gives the same ID.

```sh
sitefile build . -t site:1                     # stored only, nothing written to the context
sitefile images                                # also: image inspect, image diff, image prune, tag, rmi
sitefile save site:1 -o site.oci.tar           # or .zip / .tar.gz / .wbn / a directory
sitefile push ghcr.io/me/site:1                # any OCI registry; sitefile pull brings one back
sitefile serve -d --name site -p 8080 site:1   # serve it in the background
```

- `EXPORT / AS oci BASE nginx:alpine AT /usr/share/nginx/html` builds a runnable image on a pulled base
  ([sitefile and Docker](/sitefile/docker/)). Registry credentials come from `$SITEFILE_REGISTRY_AUTH` or the Docker
  config that `docker login` writes.
- `--platform linux/amd64,linux/arm64` writes one image index over a manifest per platform (since 0.0.8). The site
  layer is one blob shared by all of them, and with `BASE` each manifest uses that platform's base layers. One platform
  (the default is `linux/amd64`) gives the same image as before. Don't share one `SITEFILE_HOME` between sitefile
  versions older and newer than 0.0.8: an older one rewrites a multi-platform entry as a plain image.
- `--oci-layers <n>` (1 to 64) splits the files over `n` layers by a hash of each path, so pushing a new version
  uploads only the layers whose files changed.
- `--provenance` and `--sbom` attach a SLSA provenance statement and a CycloneDX file list as OCI referrers. They
  record the sitefile version, so their digests change with every release; image IDs don't.
- `--label key=value` adds an image label; `--git-labels` adds the source and revision of the git checkout.

## Export formats

```sh
sitefile build . --format zip                                 # ./dist.zip
sitefile build . -o site.tar.gz                               # format from the extension
sitefile build . --format wbn --base-url https://example.com/ # an unsigned Web Bundle
sitefile build . -o site.wbn.gz --base-url https://example.com/   # the same bundle, gzipped
```

| Format | What is written |
| --- | --- |
| `directory` (default) | The files, in `./dist/` |
| `zip`, `tar`, `tgz` | An archive of the files. Zip stores already-compressed media (png, jpg, woff2, mp4, …) without deflating it, and since 0.0.3 carries each entry's time in an extended timestamp field |
| `wbn` | An unsigned Web Bundle at `BASE`, with the `HEADER` values and exact-path `REDIRECT`s in its responses. `COMPRESSION gzip` (or `-o site.wbn.gz`) wraps it in gzip, the form fileable and packfile use |
| `swbn` | A Signed Web Bundle for an Isolated Web App: `EXPORT / AS swbn KEY <secret-id>`, signed with the Ed25519 PEM key passed as `--secret id=<id>,src=key.pem`. `build` prints the Web Bundle ID |
| `oci` | An OCI image of the files under `AT` (default `/srv/www`), on a `BASE` image when one is named. A `.tar` destination (`-o x.oci.tar`) is an OCI archive, any other an image layout directory |
| `car` | An IPFS CARv1 file of the tree as a UnixFS DAG, with the root CID kubo's `ipfs add -r --hidden --cid-version=1` gives. `build` prints the root CID |
| `html` | `index.html` with every asset it references inlined as `data:` URIs |
| `mhtml` | The same page and assets as one `multipart/related` file |
| `warc` | A WARC/1.1 web archive: one `response` record per file at `BASE`. `COMPRESSION gzip` (or `-o x.warc.gz`) gzips each record |
| `wacz` | That WARC as a WACZ 1.1.1 package with an index and a page list, which ReplayWeb.page opens |
| `epub` | An EPUB 3 book of the site's XHTML pages, index first, with a generated package and navigation document |

`EXPORT … FOR <host>` writes a directory or archive with the site rules in one host's own format
([The language](/sitefile/language/#host-files)).

Archives are reproducible: sorted entries, fixed timestamps (or `SOURCE_DATE_EPOCH`), uid/gid 0, modes 0644/0755. Both
implementations share one deflate encoder, so zip and tar.gz output is byte-identical between them.

Exports are atomic: a directory is staged next to its destination and swapped in, an archive is written to a temporary
file and renamed, and a non-empty destination outside the context is replaced only with `--force`.

## Manifests and verification

`build --manifest <file>` (and `save --manifest <file>`) writes every exported file's path, size and SHA-256, with a
Merkle root. `sitefile verify <dir|archive|image> --manifest <file>` checks a deployed or extracted copy against it
and reports missing, changed and extra files; any of them fails with `E_INTEGRITY`.

Experimental: `build --experimental-dictionary <previous build>` adds `Use-As-Dictionary` headers and a `.dcz`
Zstandard delta against the previous build for each script, style, JSON, wasm and HTML file that changed (Compression
Dictionary Transport). `sitefile serve` answers with the delta when the browser offers that dictionary.

## Network

Every command that fetches (`build`, `validate`, `inspect`, `graph`, `why`, `pull`, `push`, `vendor`, `outdated`)
takes the same settings:

- `--proxy <http://…>` / `SITEFILE_PROXY`, with `--no-proxy` / `SITEFILE_NO_PROXY`. `HTTP_PROXY` and `HTTPS_PROXY` are
  never read. A proxy never widens the fetch policy: sitefile resolves and checks the target itself first.
- `--allow-hosts` / `SITEFILE_ALLOW_HOSTS` and `--deny-hosts` / `SITEFILE_DENY_HOSTS`, checked on every hop,
  registries included. Deny beats allow, and a refused host is `E_HOST_BLOCKED` naming the rule.
- `--network strict` / `SITEFILE_NETWORK=strict` allows only the hosts you list (none when you list none), and sends
  an `IMPORT … SECRET` only to a host that `--allow-secret-host <id>=<host>` names. The default is `open`.
- `--connect-timeout`, `--read-timeout` and `SITEFILE_FETCH_TIMEOUT`.

## Caching

`TRANSFORM` results are cached in `$SITEFILE_HOME/cache/transform` (`--no-cache` to skip; `sitefile cache info|prune|du`;
`SITEFILE_CACHE_MAX`, default 1G). `cache prune --plugin <name>` clears one plugin's results. CI runs and teammates can
share them through an OCI registry with `--cache-to <registry/name:tag>` and `--cache-from <ref>`. A cache hit is used
as if the plugin had returned it, so pull caches only from registries you trust.

## Language server and editors

`sitefile lsp` is a language server over stdio: diagnostics (the same errors and lint warnings as `validate`, and since
0.0.6 schema errors of local `IMPORT … SCHEMA` on open and save), completion, hover, go to definition, references,
rename, an outline and quick fixes. It exists only in the Rust binary; in the npm package `sitefile lsp` is a usage
error that says so. It never runs plugins and never fetches.

The repository has editor support for VS Code (a `.vsix` attached to each GitHub Release; not on the Marketplace), Zed,
Neovim and Helix, under [`editors/`](https://github.com/johnhenry/sitefile/tree/main/editors).

## Environment variables

| Variable | What it sets |
| --- | --- |
| `SITEFILE_HOME` | The image store, buckets, server records and cache (default `~/.sitefile`) |
| `SITEFILE_RECIPE_NAMES` | Recipe file names to look for, comma-separated (default `Sitefile`) |
| `SITEFILE_NODE` | Absolute path of the Node binary that runs JavaScript plugins (`--node`) |
| `SITEFILE_CACHE_MAX` | Size limit of evictable cached data (default 1 GiB, `0` = no limit) |
| `SITEFILE_NO_INCREMENTAL` | `1` turns off reuse of unchanged steps in watch mode |
| `SITEFILE_REGISTRY_AUTH` | Registry credentials, as JSON: `{"ghcr.io":"user:token"}` |
| `SITEFILE_INSECURE_REGISTRIES` | Registries reached over plain HTTP, comma-separated (`--insecure-registry`) |
| `SITEFILE_PROXY`, `SITEFILE_NO_PROXY` | `--proxy`, `--no-proxy` |
| `SITEFILE_ALLOW_HOSTS`, `SITEFILE_DENY_HOSTS` | `--allow-hosts`, `--deny-hosts` |
| `SITEFILE_NETWORK` | `open` or `strict` (`--network`) |
| `SITEFILE_FETCH_TIMEOUT` | `<ms>`, or `connect=<ms>,read=<ms>` |
| `SITEFILE_SERVE_AUTH` | `user:password` for `serve` (`--auth`) |
| `SITEFILE_TLS_CERT`, `SITEFILE_TLS_KEY` | Certificate and key files for HTTPS `serve` (`--tls-cert`, `--tls-key`) |

`SOURCE_DATE_EPOCH` sets the timestamp in archives and images.
