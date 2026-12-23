---
title: "The language"
description: "Every Sitefile instruction: stages, imports, COPY and RENDER, templates, plugins, site files, checks and EXPORT."
sidebar:
  order: 2
---

A Sitefile is parsed into a typed program before anything runs, so a syntax or type error is reported with its line
and column and nothing is fetched or written. `sitefile validate` checks a Sitefile without building it.

The model: an `IMPORT` **names** a resource; `COPY`, `RENDER` and `TRANSFORM` **place** files in the current stage's
tree; `EXPORT` writes the last stage's tree out.

This page is a summary. The project's
[docs/LANGUAGE.md](https://github.com/johnhenry/sitefile/blob/main/docs/LANGUAGE.md) has the exact rules for every
clause.

## Instructions

| Instruction | What it does |
| --- | --- |
| `FROM scratch\|<dir>\|<stage>\|image <ref> [AT <dir>] [AS name]` | Starts a stage. Several `FROM`s make a multi-stage build and the last stage is exported. `image` starts from a site image's files (a theme), locked in `Sitefile.lock` when it comes from a registry. `STAGE name [FROM base]` is the same as `FROM base AS name`. A single-stage Sitefile needs no `FROM`. |
| `IMPORT name FROM <dir>\|git+https://…#ref:dir AS sitefile [ARG NAME=value]…` | The stages of another Sitefile, local or from Git, usable as `name+<stage>` in `FROM` and `--from`, with its own ARGs. |
| `ARG NAME[: type] [= value]` | A build argument (`string`, `number`, `boolean`), set with `--build-arg` or `--build-arg-file`. |
| `LET NAME[: type] = value` | A computed value. `LET name: html = …` is an HTML fragment: a template evaluated where a `RENDER` uses it. |
| `IMPORT name FROM <path or https URL> [AS file\|text\|json\|yaml\|csv\|markdown\|wbn\|html\|tree] [INTEGRITY sha256:…] [SORT BY key [DESC]] [SCHEMA <file>] [DRAFTS true\|false] [SECRET <id> AS BEARER\|AS HEADER <Name>]` | A resource. `AS tree` unpacks an archive ([Archives](#archives)); `AS markdown` reads posts with frontmatter (`SCHEMA` checks it); `AS yaml`/`csv`/`wbn` give data for templates; `AS html` is an HTML fragment from a file. |
| `COPY [--overwrite] [--from=<stage>] [--exclude=<pattern>]… [--chmod=644\|755] [--parents] <source> <dest>` | Places files. The source is a local path, `name:/path` from an import, an inline `<<EOF` body, or with `--from` a path in an earlier stage. `--exclude` filters a directory source; `--parents` keeps the source's own path under `<dest>`. |
| `RENDER [--escape=html] [--overwrite] [--from=<stage>] [--inline-svg] <template> TO <dest> [FOR item IN list [BY key] [PAGE n [FIRST <dest>]]]` | Renders a template (a file or an inline `<<EOF` body). `FOR` writes one page per element, `BY` one per tag, `PAGE` paginates. |
| `PLUGIN name FROM ./plugins/x.mjs\|x.wasm [INTEGRITY sha256:…]` | Declares a custom renderer ([Plugins](/sitefile/plugins/)). |
| `TRANSFORM [--include/--exclude=<pattern>] [<source>] WITH name TO <dest> [OPTIONS k=v …] [FOR item IN list]` | Runs a plugin. A directory source runs once per file (`TO /img/thumbs/*.png`). |
| `TOOL name` + `TRANSFORM … WITH name … ARGS …` | Runs an external program you allow with `--allow-exec name`: argv only, no shell. |
| `SITEMAP BASE <url> [TO <dest>]` | A sitemaps.org `/sitemap.xml` of the `.html` pages so far; a sitemap index with numbered parts above 50,000 URLs or 50 MiB. |
| `CANONICAL BASE <url> [PRETTY]` | Adds `<link rel="canonical">` to every page that has none (`PRETTY` drops `.html`). |
| `LANGUAGES <code>… [DEFAULT <code>]` | Names the site's language folders (`/en/…`, `/fr/…`), or pairs documents by frontmatter `lang` and `translationKey`. `CANONICAL` then adds `hreflang` alternates and `SITEMAP` adds `xhtml:link` alternates. |
| `FEED <import> BASE <url> LINK <path> [TO <dest>] [TITLE <text>] [FOR tag IN <import> BY <key>]` | An Atom `/feed.xml` from Markdown posts (`title` and `date` required), or with `FOR … BY` one feed per tag. |
| `ROBOTS [ALLOW\|DISALLOW <path>]… [SITEMAP] [TO <dest>]` | `/robots.txt`, with a `Sitemap:` line for each `SITEMAP` of the Sitefile. |
| `SECURITY_TXT CONTACT <uri>… EXPIRES <date> [ENCRYPTION <uri>]… [POLICY <uri>]…` | An RFC 9116 `/.well-known/security.txt`. A missing Contact or Expires is an error; an Expires that is near or past is a warning. |
| `REDIRECT <from> <to> [STATUS 301\|302\|303\|307\|308]`, `HEADER <pattern> <Name>: <value>` | `/_redirects` and `/_headers` for Netlify / Cloudflare Pages, also honoured by `sitefile serve`. A `wbn` export also puts the HEADER values and exact-path redirects into the bundle's responses. |
| `CSP [POLICY <policy>] [META]` | A Content-Security-Policy per page in `/_headers` (or a `<meta>` with `META`) that allows each page's inline scripts and styles by their SHA-256 instead of `'unsafe-inline'`. |
| `MIME <.ext> <type/subtype>` | A custom `Content-Type` as a `/_headers` rule, which `sitefile serve`, the hosts and a `wbn` export use. |
| `CHECKLINKS [--warn] [--external]` | Fails (or warns) on links to files that do not exist, with file and line. `--external` also requests http(s) links, under the network policy. |
| `FINGERPRINT [--overwrite] [--no-cache-headers] <pattern>… [MANIFEST <dest>] [INTEGRITY]` | Renames assets to `name.<hash>.ext`, rewrites the HTML and CSS that reference them, and writes a JSON manifest. `EXPORT` then adds `Cache-Control` lines for them to `/_headers`; `INTEGRITY` adds `integrity="sha384-…"` to the tags that load a renamed file. |
| `PRECOMPRESS [--overwrite] [gzip] [br] <pattern>… [MIN <bytes>]` | Writes `.gz` and `.br` sidecars next to matching text files of at least `MIN` bytes (default 1024) when they are smaller, for nginx `gzip_static`, Caddy `precompressed` and `sitefile serve`. `zstd` is not supported. |
| `PRECACHE [--overwrite] <pattern>… [TO <dest>] [INTO <service-worker>]` | A Workbox-style `[{url, revision}]` precache manifest, written to `/sw-manifest.json` or injected at `self.__WB_MANIFEST`. |
| `EXPORT <path> [AS <format>] [BASE <url>] [AT <root>] [COMPRESSION gzip\|none] [KEY <secret-id>] [FOR <host>]` | Must be last. The formats are in [Export formats](/sitefile/cli/#export-formats). `wbn`, `warc` and `wacz` need `BASE` (or `--base-url`); `oci` writes an image under `AT` (default `/srv/www`), on a `BASE` image when one is named; `COMPRESSION` is for `oci`, `wbn` and `warc`; `KEY` is the signing key of `swbn`; `FOR` writes the site rules for one host ([below](#host-files)). |

`RUN` is rejected: a Sitefile never runs shell commands.

## Templates

```dockerfile
RENDER --escape=html <<HTML TO /index.html
<h1>${TITLE}</h1>
<ul>${#each team as person}<li>${person.name}</li>${/each}</ul>
HTML
```

- `${NAME}` for an ARG or LET, `${name}` for a text import, `${name.key.0.key}` for a value in a data import.
- `${#each list as x}…${/each}` and `${#if value}…${/if}`. `${#each posts by tags as tag}…${/each}` groups a list as
  `RENDER … FOR … BY` does: `tag` is `{ key, count, items }`, so one page can list every tag with its count.
- `--escape=html` escapes `& < > " '` in every value; `${x|raw}` inserts one value unescaped (for rendered Markdown:
  `${post.content|raw}`). Without `--escape=html` nothing is escaped.
- `${file "/img/hero.jpg" | img alt="Our team"}` writes the tag for a file already in the stage's tree
  ([File helpers](#file-helpers)).
- `$${` writes a literal `${`. An unknown name fails with the template's line and column.

### File helpers

`${file "/path" | helper name=value …}` reads a file by its **output** path, so a `COPY`, `RENDER` or `TRANSFORM` on an
earlier line must have written it (otherwise `E_NOT_FOUND`).

| Helper | Writes |
| --- | --- |
| none, or `url` | The file's URL |
| `type`, `size` | The media type (by extension); the size in bytes |
| `integrity` | `sha384-…` of the bytes |
| `width`, `height` | An image's size, read from its header (PNG, JPEG, GIF, WebP, AVIF) |
| `datauri` | `data:<type>;base64,…`, for files of at most 32768 bytes |
| `srcset` | The `srcset` from the [image plugin](/sitefile/plugins/#the-image-plugin)'s metadata file |
| `img` | `<img>` with `src`, `width`, `height`, `loading="lazy"` and `decoding="async"` |
| `video`, `audio` | `<video src></video>`, `<audio src></audio>` |
| `source` | `<source>` with `srcset` (images) or `src`, and `type` |
| `script`, `stylesheet`, `modulepreload` | The tag, with `integrity` |
| `preload` | `<link rel="preload">`, with `as` from the extension or your `as=` |
| `pre` | `<pre>` holding the file's text, escaped |
| `svg` | The SVG's markup, inline. Needs `RENDER --inline-svg`: SVG can run scripts and nothing is sanitized |

The first six rows produce a value, escaped like any other; the tag helpers write markup, which `--escape=html` leaves
as it is (attribute values are escaped). Your attributes are added to the tag and replace a default of the same name
(`loading=eager`).

## Data

```dockerfile
IMPORT site FROM ./site.yaml AS yaml                 # ${site.nav.0.title}
IMPORT team FROM ./team.csv AS csv SORT BY joined    # FOR person IN team
IMPORT bundle FROM ./vendor/hello.wbn AS wbn         # ${#each bundle.entries as e}
IMPORT hello FROM ./vendor/hello.wbn AS tree         # COPY hello:/ /hello/
```

Markdown posts read frontmatter; `SCHEMA ./post.schema.yaml` checks it against a YAML or JSON schema, and `DRAFTS false`
leaves out posts marked as drafts. A schema property can carry `pattern: '^[a-z0-9-]+$'`, which string values (and
each element of a list) must match; patterns are a subset of JavaScript regular expressions, run in linear time.

YAML anchors, aliases and `<<` merge keys are read wherever YAML is read (data imports, frontmatter, bake files,
servers files and Compose files). Tags (`!!str`, `!custom`) are refused, and what a file's aliases expand to is
limited to 100,000 nodes.

### Archives

`IMPORT … AS tree` on a file extracts it; archives are never extracted implicitly. It reads tar, tar.gz, tar.zst, zip
(ZIP64 included), Web Bundles (plain or gzip-wrapped, as fileable and packfile write them) and WARC files (`.warc`,
`.warc.gz`). The format is detected from the bytes. An xz, bzip2, 7z or RAR file is refused with an `E_TYPE` that
names it.

- Zip entries are checked against the central directory (name, method, sizes, CRC-32, overlapping entries), so
  sitefile never extracts different files than `unzip` would. A mismatch is `E_ARCHIVE` or `E_ARCHIVE_UNSAFE`.
- OS metadata (`__MACOSX/`, `._*`, `.DS_Store`, `Thumbs.db`, `desktop.ini`) is dropped with a warning giving the count;
  `--keep-os-metadata` keeps it.

## Stages and shared Sitefiles

```dockerfile
FROM scratch AS assets
COPY ./theme/ /assets/
FINGERPRINT /assets/*.css

FROM scratch
COPY --from=assets /assets/ /assets/
RENDER --escape=html ./pages/index.html TO /index.html
EXPORT / AS directory
```

`IMPORT theme FROM ./theme AS sitefile ARG ACCENT=teal` makes another Sitefile's stages available as `theme+<stage>`,
with its own paths and ARGs, like Earthly targets. From Git (`git+https://…#ref:dir`) it is pinned in `Sitefile.lock`.

## Host files

`EXPORT / AS directory FOR netlify|cloudflare|vercel|firebase|azure|github-pages|s3` writes the `REDIRECT` and `HEADER`
rules (and `FINGERPRINT`'s cache headers and `CSP`'s policies) as that host reads them: `_redirects` and `_headers`,
Vercel's Build Output API v3, `firebase.json`, `staticwebapp.config.json`, `.nojekyll` and `CNAME`, or an S3 website
configuration. It works with `directory`, `zip`, `tar` and `tgz`. A rule the host cannot express is `E_EXPORT` naming
the rule; `build --lossy` leaves it out with a warning. `sitefile import-config` goes the other way
([Command line](/sitefile/cli/#understanding-a-build)).

## Checks

- **Lint.** `sitefile validate` (and the language server) also prints warnings with a stable rule id: `unused-name`,
  `unpinned-import`, `unpinned-image`, `render-escape`, `sitemap-order`, `shadowed-write` and `serve-ignored`. They
  never fail `validate`. `# sitefile-lint: disable=<rule>` turns a rule off for the file,
  `# sitefile-lint: disable-next-line=<rule>` for one instruction, and `validate --lint-disable <rule>` for one run.
- **Portable paths.** `EXPORT` warns about exported paths Windows cannot hold (`aux.html`, a `:`, a trailing dot or
  space) and about `_` files and folders without `/.nojekyll` (GitHub Pages). `build --strict-paths` makes them one
  `E_PATH_PORTABLE` error.
- **`.sitefileignore`** at the context root (a gitignore subset) leaves files out of directory copies and imports. A
  file named explicitly is never ignored.
- **`# sitefile=1`** before the first instruction pins the syntax version. A file without it is version 1, the only
  version so far.

## Remote and Git sources

- `https:` only, to public addresses only, checked when connecting and on every redirect; size- and time-limited; never
  decompressed or executed.
- `INTEGRITY sha256:…` pins a URL. An unpinned URL is pinned by its first build in `Sitefile.lock` and must match after
  that (`E_LOCK_MISMATCH`, rerun with `--update-lock`). `--strict-pins` refuses anything unpinned before fetching.
- `IMPORT … FROM git+https://host/repo.git#ref:path` reads Git without running `git`: protocol v2 over the same HTTPS
  client, every object's SHA-1 checked, the commit recorded, submodules refused.
- Private sources: `--secret id=token,env=API_TOKEN` with `IMPORT … SECRET token AS BEARER` (or `AS HEADER
  X-Api-Key`). The secret goes only to that import's origin.
- `sitefile vendor` stores every remote input under `vendor/sitefile/` by digest, for offline builds.
- Proxies, host allow and deny lists, and strict network mode are command-line settings:
  [Network](/sitefile/cli/#network).
