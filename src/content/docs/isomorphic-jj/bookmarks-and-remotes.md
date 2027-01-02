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
still read). `changeId` can be any [name for a change](/isomorphic-jj/history/#name-a-change),
such as `'@-'`. For a change that does not exist, the `tag` and `bookmark` methods throw
`CHANGE_NOT_FOUND`. Revsets: `tags([pattern])`, `remote_tags([pattern])`.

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
`git.import()` goes the other way: it makes a bookmark for every local branch, and none
for a remote one such as `origin/main`.

`git.export()` records the working copy first, so a bookmark on `@` also gets every
new file in the directory that `.gitignore` does not name. When a branch got other
commits and you did not move its bookmark since the last import or export, the branch
stays where it is, and the result names it in `left`. Move the bookmark to the branch
with `bookmark.move()` or `git.import()`. Or take the branch to the bookmark with
`git.export({ force: 'main' })`, which takes those commits off it.

**A rewritten change needs a forced push.** Editing or rewording a change makes a new
Git commit for it and for every change above it. If they were pushed, the next push is
rejected as non-fast-forward until you pass `force: true`.

### Bring in work from a remote

`git.fetch()` makes no bookmark for `origin/main`, and `git.import()` reads only local
branches. So point a local branch at what you fetched, import it, and put your change on
top of it. `git` is isomorphic-git here, and `dir` the directory of the repository:

```javascript
await jj.git.fetch({ remote: 'origin', refs: ['main'] });
await git.branch({
  fs, dir, ref: 'upstream', object: 'refs/remotes/origin/main', force: true,
});
await jj.git.import();                                     // `upstream` is a bookmark now
await jj.rebase({ changeId: '@', newParent: 'upstream' }); // conflicts do not stop it
```

- `rebase()` moves one change and those above it. With several changes of your own, name the
  lowest one.
- For a merge commit, call `jj.new({ message, parents: ['@', 'upstream'] })` in place of
  `rebase()`.
- `merge({ source: 'upstream' })` throws `MERGE_ERROR`, "No common ancestor found": an imported
  commit has no parents in `log()`. Its history in Git is complete.
- After `git.import()`, `main` is a bookmark too. Move it to your change with
  `bookmark.move({ name: 'main', to: '@' })` before you export and push.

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

With `createJJ({ followHead: true })`, from 2.4.0 on, you need none of that: the next command
imports the commit and puts a new change on top of it, as jj does. It does so after
`git switch` and `git reset` too. Nothing on disk changes. The next major version will turn
this on.

`edit()` of an imported commit changes that commit, as `git commit --amend` does. From 2.3.0
on it keeps the message, the author and the dates.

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

Clones (via isomorphic-git) into `dir`, relative to the `dir` of `createJJ()`. Open
the result with `createJJ({ fs, dir: directory, git, http })`, without `init()`. This
needs 2.0.1 or later; see
[Clone a repository](/isomorphic-jj/repositories/#clone-a-repository) for the author
of your commits, and for clones made by an earlier version.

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

In Node, clone, fetch and push fail after 30 seconds without a connection, or when the server
sends nothing for five minutes. To change the second limit, pass
`http: { request: (args) => http.request({ ...args, fetchOptions: { timeout: 60000 } }) }` to
`createJJ()`, in milliseconds.

`onAuth` works on `clone`/`fetch`/`push`. A failed `fetch()` throws `AUTH_FAILED`,
`NETWORK_ERROR`, or `FETCH_FAILED`; a failed `push()` throws the same or
`PUSH_FAILED`, or lists the ref in `rejectedRefs` with a `code`. A failed
`clone()` throws `NETWORK_ERROR` or `CLONE_FAILED`, with isomorphic-git's error in
`context.originalError`. For GitHub, a
fine-grained PAT as the password (any username) is the usual recipe. Never bake
tokens into browser bundles — proxy through your own backend instead.

Next: [Configuration](/isomorphic-jj/configuration/).
