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
- `git.fetch()` does not record remote-tracking bookmarks. `git.push()` warns about
  conflicted commits, but does not refuse them.
- `edit()` of a commit that `git.import()` brought in replaces its message and author.
- Two processes that write to one repository at the same moment are not kept apart.
  There is no lock between them.

## History and queries

- `file()` matches changes that contain a path, not changes that modified it.
- `log()` returns abandoned changes. `offset` is ignored.
- `split()` does not divide files between the two changes.
- `empty()` matches every change, also one with files.
- `undo()` reverts one operation; call it once for each. It takes no options, and throws
  `INVALID_ARGUMENT` for `count` or `steps`. For what it cannot revert, it throws `CANNOT_UNDO`
  ([list](/isomorphic-jj/history/#the-operation-log-undo-anything)).
- `operations.revert()` reverts only bookmark and tag moves.
- `bookmark.set()` throws `BOOKMARK_EXISTS` for an existing name; use
  `bookmark.move({ name, to })`. `tag.set()` does move an existing tag.
- `status()` lists only what is not yet in the change's snapshot. For everything
  the change contains, use `diff()`.

## Arguments

- `show()` reads `change`, not `changeId`.
- `abandon({ changeId: undefined })` abandons the working copy, as `abandon()` does. See
  [Editing history](/isomorphic-jj/history/#editing-history).
- `restore()` keeps files that the source does not have.

## Commands that always throw

These exist so that the jj command names resolve, and throw
`UNSUPPORTED_OPERATION`: `resolve()`, `diffedit()`, `fix()`, `file.track()`,
`file.untrack()`, `util.*`, and `gerrit.upload()`. There is no `run`.

## Types

`jj.git` is declared as optional, so strict mode needs `jj.git!`.

## Platforms

Node 26 or newer. `background.*`, `readStream()`, `writeStream()`, and
`file.chmod()` are Node only.
