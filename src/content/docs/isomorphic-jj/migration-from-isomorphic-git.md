---
title: "Migration from isomorphic-git"
sidebar:
  order: 9
description: "Side-by-side API comparison, what actually changes in your mental model, an honest architecture comparison, and a phased migration path."
---

If you use isomorphic-git you already know the friction: staging
choreography on every commit, conflicts that throw and stop the world,
history editing that risks losing work, and `fs, dir` threaded through
every call. isomorphic-jj is built *on* isomorphic-git, so this is not a
rip-and-replace — the two coexist in the same repository while you migrate.

## The honest framing first

isomorphic-git reimplements **Git** in pure JS; its value is portability of
the standard. isomorphic-jj reimplements **jj's model** in pure JS and
delegates Git mechanics to isomorphic-git; its value is the semantics.
Consequences you should know up front:

- isomorphic-git stays in your dependency tree (as isomorphic-jj's peer)
  as long as you want Git objects or remotes. "Full migration" means your
  *code* stops calling it directly — not that it's uninstalled.
- Colocated repos are ordinary Git repos plus `.jj/` JSON. Teammates on
  git/isomorphic-git see normal commits. Reverting is `rm -rf .jj/`.
- Everything isomorphic-git supports transport-wise (smart HTTP, CORS
  proxies, `onAuth`) applies unchanged — same engine underneath.

## Existing repositories

`jj.git.init()` works in a Git repository that has commits. Use 2.0.0 or later for
this:

- The working copy becomes a new change on top of the commit that is checked out.
  Uncommitted work is part of it.
- No branch moves, and your files stay as they are. Only `.jj/` is added to
  `.gitignore`.
- Your next `describe()` makes a commit on top and moves the current branch there.
- Only the checked-out commit becomes a change. `git log` still shows the older ones.
- That commit is a change like any other then. `absorb()`, `squash()` into it, or
  `describe()` of it rewrites it, also when it is pushed already.

It throws and changes nothing in a directory made by `git worktree add`
(`GIT_WORKTREE_NOT_SUPPORTED`), with SHA-256 object IDs or a reftable
(`GIT_FORMAT_NOT_SUPPORTED`), and when `git sparse-checkout` left files out
(`GIT_SPARSE_CHECKOUT`).

When you go on using `git commit` or `git pull` next to it, see
[After a commit made with Git](/isomorphic-jj/bookmarks-and-remotes/#after-a-commit-made-with-git).

:::danger[Up to 1.15.0, init took your commits off the branch]
Those versions moved the checked-out branch to a new root commit. If that happened to
you, the old commits are still in `.git/` until Git prunes them. Find the old tip with
`git reflog show <branch>` or `git fsck --lost-found`, and give it a name:
`git branch before-jj <sha>`.
:::

## API side-by-side

| Task | isomorphic-git | isomorphic-jj |
| --- | --- | --- |
| Setup | `git.init({ fs, dir })` + two `setConfig` calls | `createJJ({ fs, dir, git, http })` then `jj.git.init({ userName, userEmail })` |
| Commit | write file → `git.add(...)` → `git.commit({ ..., author })` | `jj.write(...)` → `jj.describe({ message })` |
| Branch + switch | `git.branch(...)` + `git.checkout(...)` | `jj.new()` — name it later (or never) with `jj.bookmark.set()` |
| Merge | `git.merge(...)` inside try/catch; conflicts block | `jj.merge({ source })` — conflicts recorded as data, nothing blocks |
| Pull | `git.pull(...)` | `jj.git.fetch()`, a local branch, `jj.git.import()` and `jj.rebase()` ([how](/isomorphic-jj/bookmarks-and-remotes/#bring-in-work-from-a-remote)) |
| Undo | `git.reset({ hard: true })` + reflog spelunking | `jj.undo()` |
| History query | `git.log({ depth })` | `jj.log({ revset: 'author(alice) & last(10)' })` |
| Fetch/push | `git.fetch/push({ fs, http, dir, ... })` | `jj.git.fetch/push({ remote, refs })` — `fs`/`dir`/`http` remembered |

The instance-based API is half the ergonomic win: `fs`, `dir`, `http`, and
author identity are given once at `createJJ()` and never again.

## The three real mental-model shifts

**1. No staging area.** `describe()` names the working-copy change; every
file write is already "in". The whole `add` vocabulary disappears — and so
does the class of bugs where you committed with a stale index.

**2. Conflicts don't block.** Where `git.merge()` forces an immediate
try/catch-and-fix detour, here the merge completes, conflicts land in
`jj.conflicts.list()` as `{ conflictId, path, type, sides }`, and you
resolve when you choose — per conflict, in bulk by strategy
(`resolveAll({ strategy: 'ours' })`), or with markers for a human.

**3. History is editable material.** A two-part change where part 1 has a
bug is not a rebase incident: `jj.edit({ changeId: part1 })`, fix,
`jj.amend()` — descendants get the fix automatically and every change keeps
its ID. And most missteps are one `jj.undo()` away, which removes much of the
fear that makes people avoid history editing in git.

## Migration path

**Phase 1 — try it beside your code.** Add `@johnhenry/isomorphic-jj` next to
isomorphic-git, 1.45.3 or later, and call `jj.git.init()` in a copy of your
repository first (see [above](#existing-repositories)).

**Phase 2 — replace write paths.** Swap `add`+`commit` pairs for
`write`+`describe`, merges for `jj.merge()`, resets for `jj.undo()`. This
is call-site-local; nothing about the repository format changes.

**Phase 3 — retire direct calls.** Route remaining fetch/push through
`jj.git.*`. Call `jj.git.export()` before a push: it makes your bookmarks Git
branches. isomorphic-git remains installed as the peer dependency. Your code
imports it only to pass the module into `createJJ()`, and for the one call that
[brings in work from a remote](/isomorphic-jj/bookmarks-and-remotes/#bring-in-work-from-a-remote).

## FAQ, condensed

- **Same repos?** Yes, colocated `.git` + `.jj`, and Git tools work on them. Of
  existing history, only the checked-out commit becomes a change.
- **Team impact?** None visible. From Git's side it's normal commits.
- **Escape hatch?** Delete `.jj/`; the commits live in `.git/`.
- **Performance?** Git ops are isomorphic-git speed by construction; jj
  metadata is JSON — fast in Node, fine in browsers, page through big
  queries with `limit` and `offset`.
- **Learning curve?** One page of concepts: working copy is a change,
  `describe` then `new`, bookmarks are for pushing, undo covers most operations
  ([not all](/isomorphic-jj/limitations/#history-and-queries)). The
  [Getting started](/isomorphic-jj/getting-started/) page covers all four.

The repo's
[`MIGRATION_FROM_ISOMORPHIC_GIT.md`](https://github.com/johnhenry/isomorphic-jj/blob/main/MIGRATION_FROM_ISOMORPHIC_GIT.md)
is the long-form version, with fuller before/after code for feature
development, conflict handling, and browser usage.
