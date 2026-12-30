---
title: "Bookmarks & remotes"
sidebar:
  order: 5
description: "Bookmarks and tags (including jj v0.44 remote tracking), the Git interop boundary, clone/fetch/push, and authentication."
---

Bookmarks are jj's named pointers — what git calls branches, minus the
requirement to have one. You work on anonymous changes and attach a
bookmark only when something *outside* the repo needs a stable name: a
remote, a release, a reviewer.

## Bookmarks

```javascript
await jj.bookmark.create({ name: 'main', changeId });   // create-only (BOOKMARK_EXISTS otherwise)
await jj.bookmark.set({ name: 'main', changeId });      // also create-only; use move()
await jj.bookmark.move({ name: 'main', to: id });       // repoint anywhere
await jj.bookmark.advance({ name: 'main', to: id });    // forward ONLY — throws
                                                        // BOOKMARK_NOT_ADVANCEABLE on non-descendants
await jj.bookmark.rename({ oldName, newName });
await jj.bookmark.delete({ name });
await jj.bookmark.list();                               // [{ name, changeId, remote }]
```

`jj.branch.*` is an alias of `jj.bookmark.*`.

In revsets: `bookmark(main)` is exact lookup, `bookmarks(feat*)` matches
patterns.

### Remote tracking

```javascript
await jj.bookmark.track({ name: 'main', remote: 'origin' });
await jj.bookmark.untrack({ name: 'main' });
await jj.bookmark.forget({ name: 'main' });   // drop local + tracking state
```

Honest caveat: `track()` records intent in `.jj/repo/store/bookmarks.json`, but
`git.fetch()` does not yet auto-populate remote-tracking state from fetched
refs — that wiring (jj v0.44's headline fetch behavior) is consciously
deferred; the repo CHANGELOG explains the architectural why. Track/untrack
lets you record and query the relationship by hand meanwhile.

## Tags

```javascript
await jj.tag.set({ name: 'v1.0.0', changeId });     // create-or-move (jj v0.35)
await jj.tag.list();                                 // supports { pattern: 'v1*' }
await jj.tag.track({ name: 'v1.0.0', remote: 'origin' });  // jj v0.44
await jj.tag.untrack({ name: 'v1.0.0' });
```

The v0.44 parity pass made tags remote-trackable exactly like bookmarks:
`tag.list()` grows a `tracking: { remote, ref }` field once tracked, and
`.jj/store/tags.json` uses a `{ tags, tracked }` envelope (the old flat format is
still read). `tag.set()` takes a full change ID or `'@'`; any other
revset, such as `'@-'`, is stored as literal text. Revsets: `tags([pattern])`, `remote_tags([pattern])`.

## The Git interop boundary

All remote work flows through isomorphic-git, which speaks Git's smart-HTTP
protocol. That means:

- `createJJ()` needs both `git` and `http` (`isomorphic-git/http/node` or
  `/web`) — without `http` you get `NETWORK_NOT_AVAILABLE`.
- Transport is HTTP(S) only. No `ssh://`, no `file://` — a local "remote"
  must be served over HTTP (the repo's
  [example 08](https://github.com/johnhenry/isomorphic-jj/blob/main/examples/08-git-interop.mjs)
  does exactly that with `git http-backend` on loopback).
- Browsers additionally need a CORS proxy for most hosts. Pass `corsProxy` to
  `createJJ()`, as in [Getting started](/isomorphic-jj/getting-started/#browser).

## Remote management, fetch, push

```javascript
await jj.git.remote.add({ name: 'origin', url: 'https://…' });
await jj.git.remote.list();      // also: remove, rename, setUrl
await jj.git.fetch({ remote: 'origin', refs: ['main'] });
   // → { fetchedRefs: [{ name: 'refs/remotes/origin/main', oid }], updatedRefs }
await jj.git.push({ remote: 'origin', refs: ['main'], force: false });
   // → { pushedRefs, rejectedRefs }
```

Shallow options on fetch/clone: `depth`, `singleBranch`, `noTags`,
`relative`. `jj.remote` has only `fetch`, `push`, and `add`; everything else is
under `jj.git`. `jj.git.root()` returns `{ root, gitDir }`.

**Push what exists as a Git ref.** Local bookmarks become `refs/heads/*`
via `git.export()`; run it before pushing a bookmark you just created.
`git.import()` goes the other way, importing Git refs as bookmarks — that's
the sync story between the two worlds.

`git.export()` records the working copy first, so a bookmark on `@` also gets every
new file in the directory that `.gitignore` does not name. When a branch got other
commits and you did not move its bookmark since the last import or export, the branch
stays where it is, and the result names it in `left`. Move the bookmark to the branch
with `bookmark.move()` or `git.import()`. Or take the branch to the bookmark with
`git.export({ force: 'main' })`, which takes those commits off it.

**A rewritten change needs a forced push.** Editing or rewording a change makes a new
Git commit for it and for every change above it. If they were pushed, the next push is
rejected as non-fast-forward until you pass `force: true`.

### After a commit made with Git

After `git commit`, `git pull`, `git merge` or `git rebase`, the methods that make
commits throw `GIT_HEAD_MOVED` and change nothing, so that the commit from Git stays
on its branch. Import it, and start a change on top of it:

```javascript
await jj.git.import();
const commitId = '…';   // error.context.commitId, or `git rev-parse HEAD`
const change = (await jj.log({ revset: 'all()' })).find((c) => c.commitId === commitId);
await jj.new({ parents: [change.changeId] });
```

Do not `edit()` an imported commit that you want to keep: the next command that
records something replaces its message and author.

**Read `rejectedRefs`.** Per-ref push failures (non-fast-forward included)
land there rather than throwing. An "OK" push with an empty `pushedRefs`
array wasn't OK.

Also note real jj refuses to push conflicted commits without
`--allow-conflicts`; this library prints a warning and pushes what you tell it
to.

## clone()

```javascript
const { directory } = await jj.git.clone({ url, dir: 'checkout' });
```

Clones (via isomorphic-git) into `dir` relative to the repo root. The instance you
call it on needs a repository of its own. Without one, `clone()` makes the clone and
then throws `WORKING_COPY_NOT_LOADED`.

**isomorphic-jj cannot work in the result**: its `.jj/` is unfinished, so `log()` and
`write()` there throw `STORAGE_CORRUPT`, and `init()` throws `ALREADY_INITIALIZED`. To
work in a clone, make it with `git` or isomorphic-git, then call `jj.git.init()` in
it ([example](/isomorphic-jj/repositories/#two-init-paths-three-modes)).

A repository that brings an entry named `.jj` is not cloned (`CLONE_FAILED`): its
state could be made up by somebody else.

## Authentication

isomorphic-git's callback auth passes straight through:

```javascript
await jj.git.push({
  remote: 'origin',
  refs: ['main'],
  onAuth: () => ({ username: 'token', password: process.env.GH_TOKEN }),
});
```

`onAuth` works on `clone`/`fetch`/`push`. A failed `fetch()` throws `AUTH_FAILED`,
`NETWORK_ERROR`, or `FETCH_FAILED`; a failed `push()` throws the same or
`PUSH_FAILED`, or lists the ref in `rejectedRefs` with a `code`. A failed
`clone()` throws `NETWORK_ERROR` or `CLONE_FAILED`, with isomorphic-git's error in
`context.originalError`. For GitHub, a
fine-grained PAT as the password (any username) is the usual recipe. Never bake
tokens into browser bundles — proxy through your own backend instead.

Next: [Configuration](/isomorphic-jj/configuration/).
