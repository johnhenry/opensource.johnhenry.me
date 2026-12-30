---
title: "Limitations"
sidebar:
  order: 8
description: "What the current release of isomorphic-jj does not do, or does not do yet."
---

This page lists behavior in the current release that differs from what you might
expect from jj, or from the library's own types and help text.

## Existing repositories and remotes

- In an existing Git repository, only the checked-out commit becomes a change. See
  [Migration](/isomorphic-jj/migration-from-isomorphic-git/#existing-repositories).
- isomorphic-jj cannot open the directory that `jj.git.clone()` makes. See
  [clone()](/isomorphic-jj/bookmarks-and-remotes/#clone).
- `git.fetch()` does not record remote-tracking bookmarks. `git.push()` warns about
  conflicted commits, but does not refuse them.
- `edit()` of a commit that `git.import()` brought in replaces its message and author.
- Two processes that write to one repository at the same moment are not kept apart.
  There is no lock between them.

## History and queries

- The revset `connected(a, b)` throws in `log()`.
- `file()` matches changes that contain a path, not changes that modified it.
- `log()` returns abandoned changes. `offset` is ignored.
- `split()` does not divide files between the two changes.
- `empty()` matches every change, also one with files.
- `undo()` reverts one operation; options such as `count` or `steps` are ignored. For
  what it cannot revert, it throws `CANNOT_UNDO`
  ([list](/isomorphic-jj/history/#the-operation-log-undo-anything)).
- `operations.revert()` reverts only bookmark and tag moves.
- `bookmark.set()` throws `BOOKMARK_EXISTS` for an existing name; use
  `bookmark.move({ name, to })`. `tag.set()` does move an existing tag.
- `status()` lists only what is not yet in the change's snapshot. For everything
  the change contains, use `diff()`.

## Arguments

- Most methods take full change IDs, not `@` or `@-`. To get an ID from a revset:
  `(await jj.log({ revset: '@-' }))[0].changeId`.
- `tag.set()` stores a revset such as `@-` as literal text. Pass a full ID or `@`.
- `show()` reads `change`, not `changeId`.

## Commands that always throw

These exist so that the jj command names resolve, and throw
`UNSUPPORTED_OPERATION`: `resolve()`, `diffedit()`, `fix()`, `file.track()`,
`file.untrack()`, `util.*`, and `gerrit.upload()`. There is no `run`.

## Types

The type definitions are incomplete:

- `jj.new()` is not declared as a method. Write `(jj as any).new({ message })`.
- The `http` clients of isomorphic-git do not match the type of `createJJ()`'s
  option, although they work. Write `http: http as any`.
- The `force` option of `workspace.remove()` and some methods, such as
  `simplifyParents()`, are missing. `jj.git` is declared as optional, so strict
  mode needs `jj.git!`.

## Platforms

Node 26 or newer. `background.*`, `readStream()`, `writeStream()`, and
`file.chmod()` are Node only.
