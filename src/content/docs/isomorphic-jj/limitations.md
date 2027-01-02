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
- `git.fetch()` does not record remote-tracking bookmarks, and `origin/main` is not a revset. An
  imported commit has no parents in `log()`, so `merge()` finds no common ancestor with it. See
  [Bring in work from a remote](/isomorphic-jj/bookmarks-and-remotes/#bring-in-work-from-a-remote).
- `git.push()` warns about
  conflicted commits, but does not refuse them.
- After a commit made with Git, the methods that make commits throw `GIT_HEAD_MOVED`, unless
  you pass `followHead: true`. See
  [After a commit made with Git](/isomorphic-jj/bookmarks-and-remotes/#after-a-commit-made-with-git).

## Several processes

From 2.4.0 on, a lock keeps processes and instances apart that work on one repository. Each
method waits until no other one is at work, and throws `LOCKED` after `lockTimeout`
(60 seconds). From 2.6.1 on, the one that waits longest goes first, once it has waited for five
seconds. Before, chance decided. All processes need 2.6.1 or later for that. The lock has limits:

- Two methods that you call one after the other are not one step. Another process can come
  in between.
- Git and the `jj` CLI do not know the lock. Do not run them on the repository at the same
  moment.
- A process that does nothing for 30 seconds in the middle of a method, because it is
  suspended or busy, counts as gone.
- Where the lock cannot be written, in a read-only repository or on a full disk, methods that
  change something throw `STORAGE_WRITE_FAILED`. Those that only read go on, and do not
  record what is new on disk.
- After a command with `sudo`, `.jj/repo/lock` can belong to root. Give it back with `chown`.
- `git.fetch()`, `git.push()` and `git.clone()` do not hold the lock while they use the network.
- A call from elsewhere while a merge driver of yours runs is not kept apart from the merge.
  `await` the merge before you change something else.

## History and queries

- `rebase()` ignores `paths`, without an error, and moves the whole change.
- `file.annotate()` gives the same change for all lines of a file, and not the one that modified
  each line.
- `file()` matches changes that contain a path, not changes that modified it.
- `log()` returns abandoned changes, marked `abandoned: true`.
- `split()` without `paths` leaves all files in the first part. It has no interactive mode.
- `undo()` reverts one operation; call it once for each. It takes no options, and throws
  `INVALID_ARGUMENT` for `count` or `steps`. For what it cannot revert, it throws `CANNOT_UNDO`
  ([list](/isomorphic-jj/history/#the-operation-log-undo-anything)).
- `operations.revert()` throws `CANNOT_REVERT` when a later operation changed the same thing
  again, and for operations that changed only files on disk, workspaces, sparse patterns or
  Git remotes. jj keeps both versions in some of these cases.
- `bookmark.set()` throws `BOOKMARK_EXISTS` for an existing name; use
  `bookmark.move({ name, to })`. `tag.set()` does move an existing tag.
- `status()` lists only what is not yet in the change's snapshot. For everything
  the change contains, use `diff()`.

## Arguments

- `abandon({ changeId: undefined })` abandons the working copy, as `abandon()` does. See
  [Editing history](/isomorphic-jj/history/#editing-history).
- `restore()` keeps files that the source does not have, unlike jj. Pass `removeExtra: true` to
  remove them. A directory in its `paths` restores nothing.

## Commands that always throw

These exist so that the jj command names resolve, and throw
`UNSUPPORTED_OPERATION`: `resolve()`, `diffedit()`, `fix()`, `file.track()`,
`file.untrack()`, `util.*`, and `gerrit.upload()`. There is no `run`.

## Types

`jj.git` is declared as optional, so strict mode needs `jj.git!`.

## Platforms

Node 26 or newer. `background.*`, `readStream()`, `writeStream()`, and
`file.chmod()` are Node only.
