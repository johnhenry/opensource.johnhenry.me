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
- The `corsProxy` option is not read. Rewrite URLs in the `http` client instead.

## History and queries

- `last(7d)`, `since()`, and `between()` match nothing.
- `descendants()`, `range()`, `common_ancestor()`, and `diverge_point()` take only
  full change IDs, and `connected()` throws.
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
- `diff()` and `status()` do not show a `write()` until the next `snapshot()`,
  `describe()`, or `new()`. `status().modified` can stay empty; use `diff()`.

## Arguments

- `abandon()` reads `changeId`, not `revision`.
- `show()` reads `change`, not `changeId`.
- `workspace.remove()` fails; use `workspace.forget({ id })`.

## Commands that always throw

These exist so that the jj command names resolve, and throw
`UNSUPPORTED_OPERATION`: `resolve()`, `diffedit()`, `fix()`, `file.track()`,
`file.untrack()`, `util.*`, and `gerrit.upload()`. There is no `run`.

## Types

The shipped `types.d.ts` fails to compile with `skipLibCheck: false`, and it is
missing some of the API, including the merge-driver exports and `metaedit()`.

## Platforms

Node 26 or newer. `background.*`, `readStream()`, `writeStream()`, and
`file.chmod()` are Node only.
