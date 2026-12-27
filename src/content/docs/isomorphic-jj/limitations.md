---
title: "Limitations"
sidebar:
  order: 8
description: "What the current release of isomorphic-jj does not do, or does not do yet."
---

This page lists behavior in the current release that differs from what you might
expect from jj, or from the library's own types and help text.

## Existing repositories and remotes

- `init` does not import an existing Git repository. It moves `main` to a new
  root commit. See
  [Migration](/isomorphic-jj/migration-from-isomorphic-git/#existing-repositories).
- `git.clone()` produces a git-level clone, with the same caveat for `init` inside
  it.
- `git.fetch()` does not record remote-tracking bookmarks, and `git.push()` does
  not refuse conflicted commits.

## History and queries

- The revset `connected(a, b)` throws in `log()`.
- `file()` matches changes that contain a path, not changes that modified it.
- `log()` returns abandoned changes. `offset` is ignored.
- `split()` does not divide files between the two changes.
- `undo()` does not move bookmarks or tags back.
- `undo()` and `operations.restore()` do not reverse the file changes made by
  `merge()` or `absorb()`.
- `bookmark.set()` throws `BOOKMARK_EXISTS` for an existing name; use
  `bookmark.move({ name, to })`. `tag.set()` does move an existing tag.
- `new({ parents: [a, b] })` starts from the first parent's files. It does not
  merge the others.
- `status()` lists only what is not yet in the change's snapshot. For everything
  the change contains, use `diff()`.

## Arguments

- Most methods take full change IDs, not `@` or `@-`. To get an ID from a revset:
  `(await jj.log({ revset: '@-' }))[0].changeId`.
- `abandon()` with a string instead of an object abandons `@`.
- `show()` reads `change`, not `changeId`.

## Commands that always throw

These exist so that the jj command names resolve, and throw
`UNSUPPORTED_OPERATION`: `resolve()`, `diffedit()`, `fix()`, `file.track()`,
`file.untrack()`, `util.*`, and `gerrit.upload()`. There is no `run`.

## Types

The type definitions are incomplete:

- `jj.new()` is not declared as a method. Write `(jj as any).new({ message })`.
- `node:fs` and the `http` clients of isomorphic-git do not match the types of
  `createJJ()`'s options, although they work. Write `fs: fs as any` and
  `http: http as any`.
- The `force` option of `workspace.remove()` and some methods, such as
  `simplifyParents()`, are missing. `jj.git` is declared as optional, so strict
  mode needs `jj.git!`.

## Platforms

Node 26 or newer. `background.*`, `readStream()`, `writeStream()`, and
`file.chmod()` are Node only.
