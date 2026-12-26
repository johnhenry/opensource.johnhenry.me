---
title: "Security model"
description: "What building someone else's Sitefile can and cannot do: reads stay in the context, remote means public HTTPS, pins are enforced, nothing executes unless you allow it by name, and serve answers only local names."
sidebar:
  order: 8
---

A Sitefile can come from someone else: a Git URL, a theme image, a shared stage. So a build treats its Sitefile as
untrusted input. Templates, imports and WebAssembly plugins are data. JavaScript plugins and external tools are code,
and they run only when you name them on the command line.

## What sitefile guarantees

- **Local reads stay inside the build context.** No `..`, absolute paths or symlinks out. Hard-linked files are refused
  (`E_HARDLINK`) unless `--allow-hardlinks`, because a hard link can alias a file outside the context.
- **Remote imports are `https:` only, to public addresses only.** Checked when connecting (so DNS rebinding can't slip
  past) and on every redirect; bodies are size- and time-limited and never decompressed or executed. An explicit proxy
  (`--proxy`; `HTTP_PROXY` and `HTTPS_PROXY` are never read) does not widen this: sitefile resolves and checks the
  target itself before handing it to the proxy. `--allow-hosts` and `--deny-hosts` narrow it further, on every hop.
- **Strict network mode is opt-in.** With `--network strict` a build contacts only the hosts you list with
  `--allow-hosts`, none when you list none, and a refused host fails with `E_HOST_BLOCKED` naming the flag to add.
  `sitefile hosts` lists the hosts a build needs before any is contacted ([Network](/sitefile/cli/#network)).
- **Pins are enforced.** An unpinned URL is locked in `Sitefile.lock` and must match afterwards; `--strict-pins` refuses
  any remote import, registry `FROM image` or `BASE` image that is not pinned, before anything is fetched.
- **Git imports run no `git`.** Protocol v2 over the same HTTPS client and policy, every object's SHA-1 checked, symlinks
  kept inside the tree, submodules refused.
- **Archives are checked before they are used.** `IMPORT … AS tree` and `serve` of an archive refuse unsafe entries
  (absolute or `..` paths, links, devices: `E_ARCHIVE_UNSAFE`) and archives over the limits (10,000 entries, 500 MiB,
  a 100:1 compression ratio: `E_ARCHIVE_LIMIT`). A zip whose local headers disagree with its central directory, or
  whose entries overlap or fail their CRC-32, is refused, so sitefile never extracts different files than another
  unzipper would.
- **Secrets go only where they are sent.** A `--secret` reaches only its import's own origin, and never the output,
  caches, `Sitefile.lock`, vendor files, provenance, traces or messages. In strict network mode it is sent only to a
  host that `--allow-secret-host <id>=<host>` names.
- **Nothing executes unless you allow it by name.** JavaScript plugins need `--allow-plugin <name>` and run under Node's
  permission model with a heap limit, on a Node that is checked to be version 26 or later; `TOOL` programs need
  `--allow-exec <name>` and run with argv only, no shell, a scrubbed environment. A Sitefile cannot allow itself.
  `INTEGRITY` on a JavaScript plugin pins every file in its folder. Import-free WebAssembly plugins run under a time
  and memory limit with no flag.
- **Attachments are sandboxed and fail closed.** `serve --attach` runs import-free WebAssembly only, on requests without
  their `authorization`, `cookie` and `proxy-authorization` headers (unless you add `headers=sensitive`), and any failure answers `500` ([Attachments](/sitefile/serve/#attachments)).
- **No silent overwrites.** Different content at an existing path fails without `--overwrite`; paths differing only in
  case always fail; every path is Unicode NFC.
- **Exports are atomic**, and a non-empty destination outside the context is replaced only with `--force`.
- **`sitefile serve` listens on `127.0.0.1`**, GET and HEAD only, no directory listings, unless `-p` names another
  address.
- **`serve` answers only local names.** A request whose `Host` is not `localhost`, `*.localhost` or an IP address is
  refused with `403`, so a web page that DNS-rebinds its name to `127.0.0.1` cannot read a local server.
  `--allowed-host` adds names.
- **`serve` proxies only where you allow it.** A `_redirects` proxy rule in a site you serve reaches only hosts in
  `--allow-hosts`; others get a `502` naming the flag. Proxying follows the build's fetch policy and never forwards
  cookies or `Authorization`.
- **The BuildKit frontend grants nothing by default.** Under `docker build`, the network, plain http, private
  addresses and JavaScript plugins are each a `SITEFILE_FRONTEND_…` build argument from the command line; a recipe
  cannot set them ([sitefile and Docker](/sitefile/docker/#build-arguments)).

## What is still yours

- **What you allow is trusted code.** `--allow-plugin` on a Sitefile you did not write runs its author's JavaScript on
  your machine (Node's permission model is a seat belt, not a defence against malice). `--allow-exec` runs a program
  from your `PATH`, with your privileges and no sandbox, with arguments the Sitefile chose. Read them first.
- **The content you build.** Nothing is escaped without `RENDER --escape=html`, and `${x|raw}` opts out per value.
  Markdown and data imported from elsewhere end up in your pages.
- **Whether the first locked version was the right one.** The lockfile catches a change; it can't tell you the content
  you locked first was what you meant. Use `INTEGRITY`, `@sha256:` and `--strict-pins` for builds that must be
  reproducible.
- **Which hosts an open build contacts.** The default network mode is `open`: a Sitefile you did not write can make
  the build contact any public HTTPS host its author chose, clone Git repositories and pull registry images, and send
  a `--secret` you supplied to the host its `IMPORT … SECRET` names. Use `--network strict` for builds you did not
  write.
- **Caches are trusted.** A `TRANSFORM` cache hit, local or from `--cache-from`, is used as if the plugin had returned
  it. Only pull caches from registries you trust; `--no-cache` skips them. The Rust binary also loads compiled wasm
  modules from `$SITEFILE_HOME/cache/wasm` as native code (`SITEFILE_NO_WASM_CACHE=1` turns that off).
- **Signing.** `EXPORT … AS wbn` writes an unsigned Web Bundle. `EXPORT … AS swbn KEY <secret-id>` writes a Signed Web
  Bundle with the Ed25519 key you pass as a `--secret`; keeping that key is yours. sitefile does not sign OCI images or
  their attestations.
- **A shared server.** `serve --auth` keeps people without the password out, but over plain HTTP the password and the
  pages travel in the clear. Use it on networks you trust, or with `--tls-cert`.
- **Every widening flag.** `--allow-http`, `--allow-private-network`, `--allow-hardlinks`, `--force`,
  `--allowed-host '*'` and `serve -p 0.0.0.0:…` each turn one guarantee off for that build or server.
