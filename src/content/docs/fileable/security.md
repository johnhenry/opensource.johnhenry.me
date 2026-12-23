---
title: "Security model"
description: "What fileable guarantees about commands, output paths and archives, and what stays your responsibility."
sidebar:
  order: 6
---

A template is a program: rendering it runs its code. The guarantees below are about what fileable itself will do with
the tree a template returns, and with files that didn't come from you, such as an archive being decoded.

## Commands

The `cmd` attribute is the one thing that runs a shell command. It throws unless you pass `allowExec: true` or
`--allow-exec`. A project manifest can't turn it on.

Once allowed, the command runs with your process's permissions, unsandboxed. Only allow it for templates you trust.

## Writing inside the output directory

- A name or `<Rm>` target that would leave `outDir` (`..`, an absolute path, a drive letter, a backslash) throws
  `E_UNSAFE_PATH` before anything is written.
- A symlink or junction already in `outDir` is followed only if its target is inside `outDir`. A file being replaced
  is never written through: an existing link at that path is removed and a regular file is created.
- `fileable clean` checks every path in the lock file first, and removes nothing if one is unsafe.
- Names Windows would mishandle (`CON`, `nul.txt`, a `:`, a trailing dot or space) are refused on every platform.
- Paths that differ only in case or Unicode normalization throw on every platform.

Not covered: another process swapping a path for a link while a build runs, and where a `<File symlink>` you write
points.

## Decoding archives

`<Dir src decode="zip"|"wbn">` checks every entry name before using any of them. An entry that could land outside
the `<Dir>` throws `E_UNSAFE_ENTRY` and nothing from the archive is written. Zip symlink, device and duplicate
entries are refused too.

The content of the entries is not vetted. An archive from someone else is untrusted input.

## Archive limits

Decoding stops with `E_ARCHIVE_LIMIT` as soon as an archive crosses a limit.

| Limit | Default |
| --- | --- |
| `maxBytes`: total uncompressed bytes | 1 GiB |
| `maxEntries`: entries | 100,000 |
| `maxEntryBytes`: uncompressed bytes per entry | 256 MiB |
| `maxRatio`: uncompressed / compressed, checked past 1 MiB | 100 |

Change them with `<Dir decodeLimits={{ maxEntryBytes: … }}>`, the `decodeLimits` render option or manifest key, or
the `--max-*` flags. Precedence per key: prop, flag, manifest, default. The size of the archive file itself is not
limited.

## Node's permission model

The CLI runs under `node --permission`; see
[the flags it needs](/fileable/machine-interface/#running-under-nodes-permission-model).

## The output

fileable writes what the tree describes. It does not sanitize content: escaping user data in a generated page, or
setting a Content Security Policy, is up to you.
