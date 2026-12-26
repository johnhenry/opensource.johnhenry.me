---
title: "Serving"
description: "sitefile serve: images, folders, archives and buckets over HTTP, what a request is answered with, sharing options, live reload, detached servers, servers files and Compose files, and the site handler as a function."
sidebar:
  order: 4
---

```text
sitefile serve [-p [host:]port] [-d] [--name n] [--spa] <image|./dir|archive|bucket:name[/prefix]>
sitefile serve --watch [-p [host:]port] [build options] [context]
sitefile servers [-a] [--json]
sitefile server stop|rm [-f]|restart|logs [-f] <name|id>
sitefile bucket create|ls|rm <name> | put|get|rm <name>/<path> | snapshot <name> -t <tag> | restore <tag> <name>
sitefile up | down | ps [-f file] [name…]
```

`sitefile serve` is a preview server for a built site. It serves an image from the local store, a directory, an
archive file (zip, tar, tar.gz, tar.zst, Web Bundle, WARC, or an OCI image archive; the format is read from the
bytes), or a [bucket](#buckets). A directory or archive is a snapshot read at start; a zip is served in place, so
memory does not grow with it. From a directory or an archive, hidden files (other than `.well-known`) and OS metadata
files are not served.

## What a request is answered with

- It binds `127.0.0.1` and a free port unless `-p` says otherwise, answers GET and HEAD, and lists no directories.
  `0.0.0.0` is bound only when you write it in `-p`; then it prints a `Network:` URL per interface address.
- **Host check.** A request whose `Host` is not `localhost`, `*.localhost` or an IP address gets `403`, so a web page
  that DNS-rebinds its name to `127.0.0.1` cannot read a local server. `--allowed-host <name>` adds names
  (`.example.test` for subdomains, `*` for any).
- **Paths.** `/about` is answered from `/about.html`, `/about/` redirects there when only `about.html` exists, and a
  missing path gets the nearest directory's `404.html`. In the foreground the 404 page lists near misses, such as a
  path that differs only in letter case.
- **`_redirects` and `_headers`** are applied as Netlify applies them: splats, `:placeholders`, query parameters,
  `Language=`, `Cookie=` and `Country=` conditions (`--country` sets the country), redirects (301, 302, 303, 307,
  308), `200` rewrites, and 404, 410 and 451 rules. Every line the server ignores is a warning with its line and
  reason; `--strict-site-files` makes that an error.
- **Caching and transfer.** ETags and `304`, `Last-Modified`, single byte ranges (`206`), precompressed `.br` and
  `.gz` sidecars chosen by `Accept-Encoding`, and a `103 Early Hints` response for a page whose `_headers` has `Link`
  preloads. `--compress` gzips text files on the fly.
- **Content types** come from one table of about 75 extensions plus the extensionless well-known files
  (`apple-app-site-association`, `webfinger`, …). `MIME` rules of the Sitefile, `--mime ext=type` and
  `--mime-file mime.types` add to it.

## Options

| Option | What it does |
| --- | --- |
| `--spa`, `--spa-exclude <glob>`, `--spa-fallback <path>` | Answers page navigations to missing paths with the nearest `200.html` or `index.html`. Subresources still get 404 |
| `--base /repo/` | Serves the site under a path prefix, as a GitHub Pages project site is |
| `--rewrite-base <url>` | Replaces the production URL in served HTML, CSS and XML with the local one. On by default under `--watch`; never applied to exports |
| `--host-profile netlify\|cloudflare\|vercel\|github-pages\|firebase`, `--html-handling <mode>` | Routes like that host: canonical page URLs, whether `_redirects` and `_headers` are read, which 404 answers |
| `--cors`, `--isolate` (`--coep credentialless`) | `Access-Control-Allow-Origin: *` and preflights; cross-origin isolation headers for `SharedArrayBuffer` and wasm threads |
| `--max-age <secs>`, `--immutable`, `--max-age-html <secs>` | Previews production `Cache-Control` values. Without them every file is `no-cache` |
| `--throttle 3g\|slow-3g\|<kbit>[/<ms>]` | Limits bandwidth and adds latency |
| `--proxy /api=http://localhost:3000` | Forwards GET and HEAD under a prefix to a dev backend. A `_redirects` rule with status 200 and a URL target is a proxy too, but only to hosts in `--allow-hosts`. Proxying follows the build's fetch policy and never forwards cookies or credentials |
| `--auth user:password`, `--auth-file <htpasswd>`, `SITEFILE_SERVE_AUTH` | HTTP basic authentication on every request. htpasswd `{SHA}` and bcrypt entries are read. Only a verifier is stored |
| `--allow-ip <cidr>`, `--deny-ip <cidr>`, `--max-connections-per-ip <n>` | Limits which clients are answered, and how many connections one may hold |
| `--random-route`, `--stop-after <n>[s\|m\|h\|d]` | A secret path prefix; a server that stops by itself |
| `--tls-cert <pem>`, `--tls-key <pem>` | HTTPS with your certificate (HTTP/1.1). No CA is created |
| `--open[=path]`, `--qr` | Opens the browser at start; prints a QR code of the URL |
| `--log-format json`, `--log-ip`, `--quiet` | The access log as one JSON object per line, with client addresses, or off |

`SITEFILE_SERVE_AUTH`, `SITEFILE_TLS_CERT` and `SITEFILE_TLS_KEY` are listed with the other
[environment variables](/sitefile/cli/#environment-variables).

In a terminal, a foreground server reads single keys: `o` opens the browser, `u` prints the URLs, `r` rebuilds or
re-reads, `c` clears the screen, `q` quits and `h` lists them.

On a bind other than loopback, responses carry `X-Robots-Tag: noindex`, and `--auth` warns that basic authentication
over plain HTTP sends the password in the clear.

## Live reload

`sitefile serve --watch <context>` builds in memory, serves the result and rebuilds on change. On a directory without
a Sitefile it serves the directory and re-reads it. Pages get a same-origin script (`/__sitefile/reload.js`, so a
`script-src 'self'` policy allows it) that listens on the reserved `/__sitefile/reload` event stream:

- When only stylesheets changed, the page swaps them without reloading (`--no-css-inject` turns that off).
- When only existing HTML changed, the page is updated in place and keeps scroll, focus and form input
  (`--reload full` always reloads).
- While a rebuild runs the page shows a badge, and a failed build shows an overlay with the error and its location
  (`--no-overlay`). The last good build keeps being served.
- Uncaught errors, `console.error` and `console.warn` from the page appear in the server log (`--console` adds `log`
  and `info`).
- `--navigate-to-changed` sends open pages to the one page a rebuild changed. `--sync[=scroll]` makes open pages
  follow each other's navigation (and scrolling), for checking several devices at once.
- Before a reload the script unregisters the origin's service workers and empties its caches, so a caching service
  worker does not hide the new build (`--keep-service-workers`).

`serve --reload` without `--watch` (an image, an archive, a directory snapshot) injects the same script only so that
pages left open reload after the server restarts.

## Detached servers

```sh
sitefile serve -d --name site -p 8080 site:1   # prints the server ID and returns
sitefile servers                               # NAME SITE URL STATUS ID
sitefile server logs -f site
sitefile server restart site
sitefile server stop site; sitefile server rm site
```

A detached server keeps its options in a record under `$SITEFILE_HOME/servers/`, so `server restart` starts it the
same way. `serve -d --watch` works too, for a directory (since 0.0.4) and for a Sitefile project (since 0.0.6); since
0.0.9 it returns only once the first build has finished. Detached servers are not supported on Windows.

## Buckets

A bucket is the mutable counterpart of an image: a named tree of files in the store, where files are put and changed
(since 0.0.9).

```sh
sitefile bucket create site
sitefile bucket put site ./dist                            # fill it from a directory
echo '<h1>hi</h1>' | sitefile bucket put site/index.html   # or one file at a time
sitefile serve -d --name site bucket:site                  # new requests see later changes
sitefile bucket snapshot site -t site:1                    # an image of its current files
sitefile bucket restore site:1 site --overwrite --delete   # check a version out again
```

- A server on a bucket follows it: a request after a `put` sees the new file within about 250 ms, and with `--reload`
  open pages reload.
- `bucket snapshot` writes the image that `build -t` would make from a recipe copying the same files (same ID). It
  leaves hidden files out unless `--include-hidden`.
- `put --batch` and `restore --batch` publish a set of changes with one rename, journaled so a crash keeps the old
  tree.
- Bucket names are lowercase and one path segment. Paths refuse `..`, absolute and backslash paths, non-portable
  names and case collisions, and a bucket never follows a symbolic link or reads a hard-linked file.

## Several servers: `up`, `down`, `ps`

`sitefile up` starts several detached servers from one file, idempotently: it leaves running ones alone, restarts
exited ones and replaces changed ones. `sitefile ps` lists them and `sitefile down` stops and removes the ones it
started. `up docs app` (names on the command line) limits each command to those entries.

The file is a servers file (`sitefile.servers.yaml`, `.yml` or `.json`):

```yaml
servers:
  docs:
    source: ./docs/dist       # a directory, an archive file, an image, or bucket:<name>
    publish: 8081             # [host:]port (default: 127.0.0.1 and a free port)
  app:
    source: app:1             # an image from the local store
    spa: true
```

or, since 0.0.10, a Compose file (`sitefile up -f compose.yaml`; without `-f`, `compose.yaml`, `compose.yml`,
`docker-compose.yaml` and `docker-compose.yml` are tried after the servers file names). sitefile reads the part of
Compose that means something for a site, serves the services that are sites, and names the ones it leaves:

```yaml
# compose.yaml
services:
  docs:
    image: nginx:alpine                   # what docker compose runs; sitefile serves the folder itself
    volumes: ["./docs:/usr/share/nginx/html:ro"]
    ports: ["8081:80"]
    labels:
      dev.sitefile.site: "true"           # this service is a site
  app:
    build: ./app                          # a context with a Sitefile: built in memory, rebuilt on change
    depends_on: [docs]
  db:
    image: postgres:16                    # not a site
```

```text
$ sitefile up -f compose.yaml
Started docs (3f2a…) serving /work/docs at http://127.0.0.1:8081/
Started app (9c41…) serving /work/app at http://127.0.0.1:52144/
Left for a container engine: db (image postgres:16)
```

- A service is a site when its `dev.sitefile.site` label says so. Without the label it is one when its image is a
  site image of the local store (nothing is pulled to find out), its `build` context holds a recipe, or it has
  neither and lists a folder under `volumes`.
- `image`, `build`, `ports` (one entry; `127.0.0.1` unless a host is written), `volumes` (one bind mount), `labels`
  (`dev.sitefile.serve.spa`, `.isolate`, `.reload`), `profiles` (`up --profile`, `COMPOSE_PROFILES`) and `depends_on`
  are read. Keys that are not read are named once in a warning.
- `${VAR}` interpolation with `.env` (and `--env-file`), YAML anchors and merge keys, `include` and `extends` work as
  in Compose. Included and extended paths must stay inside the project directory unless `--allow-outside`.
- `up --strict` makes a service that is not a site an error. `up --export compose` prints a servers file as a Compose
  file.
- The stock `nginx:alpine` image does not read `_redirects` or `_headers`: the same file behaves differently there
  for a site that relies on them.

## The site handler

What `serve` answers is also a function (since 0.0.8), for places with no port to listen on: a service worker, Deno,
Bun or an edge runtime, another HTTP server, or a test.

```ts
import { createSiteHandler } from '@johnhenry/sitefile/site-handler';   // no node: module in its graph

const bytes = new TextEncoder().encode('<h1>Hi</h1>');
const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
const digest = 'sha256:' + [...hash].map((b) => b.toString(16).padStart(2, '0')).join('');   // the ETag is made of it
const files = new Map([['/index.html', { bytes, digest }]]);
const tree = {                                                           // a SiteTree: any object with these four
  get: (path) => files.get(path),
  isFile: (path) => files.has(path),
  isDirectory: (path) => path === '/',
  entries: () => files.entries(),
};
const handler = createSiteHandler(tree, { spa: true });                  // (request: Request) => Promise<Response>
const response = await handler(new Request('https://site.test/'));
```

- The handler applies the routing rules above: clean URLs, `404.html`, `_redirects`, `_headers`, ETags, ranges,
  sidecars, and the options `spa`, `base`, `rewriteBase`, `cors`, `isolate`, `cache`, `compress`, `mime`, `profile`
  and `allowedHosts`. `createSiteResponder` is the same on request parts (`{ method, target, headers }`).
- It has no listener, no authentication, no IP rules and no access log: `sitefile serve` adds those around it. The
  `Host` header is read and checked only when you pass `allowedHosts`.
- A file's `digest` must be `sha256:<hex>` of its bytes and change with the content, or the answer is a `500`.
- Proxy rules need a `proxy.fetch` you supply; without it every proxy rule is a `502`. A target must be `https:` and
  public by its literal host unless `proxy.allow` widens that.
- `base` and `rewriteBase` throw when the handler is created if they cannot be normalized. `isolate`
  takes `true` (the same as `'require-corp'`), `'require-corp'` or `'credentialless'`, and throws for anything else. In
  0.0.10, `true` answered every request with `500`.

## Attachments

An attachment is an import-free WebAssembly module that `serve` runs on every request (since 0.0.11):

```sh
sitefile serve ./dist --attach './gate.wasm@sha256:<digest>:header=x-key;keys=k1,k2'
```

The text after the last option is the module's own configuration. This one is the example
[access gate](https://github.com/johnhenry/sitefile/tree/main/examples/attachments) from the repository: a request
without a valid `x-key` header gets a `403`.

- **What it can do.** It runs before the rules and again on the final status and headers. It can pass, edit headers,
  rewrite the path or respond itself. It has no files, network or clock.
- **What it sees.** The method, path, query, headers and client address, and two values for each call:
  `now` (the time in seconds) and `random` (32 hex digits). `authorization`, `cookie` and
  `proxy-authorization` are removed unless you add the option `headers=sensitive`.
- **Limits.** 64 MiB of memory and 50 ms for each call (`--attach-memory`, `--attach-timeout`), and four calls at once.
- **Every failure answers `500`**, never the file: a trap, a timeout, a wrong result.
- **Pin the file** with `@sha256:<digest>`. Without it, `serve` starts with a warning that names the digest.
- **Detached servers** take the same options, and a servers file takes `attach:`. The record of the server keeps the
  configuration, keys included, in a file only you can read. `servers --json` leaves it out.
- **An image can suggest an attachment**: a module under `/_attach/`, named by the labels
  `dev.sitefile.attach.<name>.file`, `.digest` and `.about`. `serve <image>` only prints a note about it. It runs when
  you pass `--attach <name>`.
- **Files under `/_attach/` are never served** (a `404`, as for `_redirects`).

The repository's
[docs/CLI.md](https://github.com/johnhenry/sitefile/blob/main/docs/CLI.md#attachments) has the module interface.

## Server identity

A process that starts detached servers can give them a key in `$SITEFILE_SERVER_KEY` (64 hex digits). A request with an
`x-sitefile-challenge` header is then answered with an HMAC proof, so the process can check that the server on that
connection is the one it started. Without a key the header is ignored (since 0.0.11).
