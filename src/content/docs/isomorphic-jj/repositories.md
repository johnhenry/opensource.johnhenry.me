---
title: "Repositories"
sidebar:
  order: 2
description: "Repository lifecycle, on-disk layout, storage backends, the working-copy snapshot model, workspaces, and the event system."
---

A repository is whatever directory you hand to `createJJ()`. This page is
about what lives inside it and which moving parts you've opted into.

## createJJ() options

```javascript
const jj = await createJJ({
  fs,          // required: Node fs, LightningFS, or any fs.promises-compatible impl
  dir,         // required: absolute path to the repo root
  git,         // optional: the isomorphic-git module — enables the Git backend
  http,        // optional: isomorphic-git http client — enables remotes
  backend,     // optional: a custom backend object, used when `git` is not passed
  autoSnapshot,// optional: default true — walk the disk before reads/commits
  corsProxy,   // optional: proxy URL for clone, fetch, and push (browsers)
  author,      // optional: { name, email }, if init() does not set a user
  onProgress,  // optional: default progress callback for clone, fetch, and push
});
```

A user given to `init()` wins over `author`, and an `onProgress` passed to one
call wins over the one here.

The instance is stateful and scoped to `dir`; create one per repository.
Everything hangs off namespaces: `file.*`, `bookmark.*`, `tag.*`, `git.*`,
`workspace.*`, `operations.*`, `conflicts.*`, `config.*`, plus the core
methods (`describe`, `new`, `log`, …).

## Two init paths, three modes

| Call | What you get |
| --- | --- |
| `jj.init({ userName, userEmail })` | Storage-only: `.jj/` metadata, no Git objects. Fast, runs anywhere, no peers needed. |
| `jj.git.init({ userName, userEmail })` | Colocated: `.git/` + `.jj/`. Real commits on `describe()`; git CLI and jj tooling both work in the tree. |
| `jj.git.clone({ url, dir })` | A git-level clone with `.jj/` scaffolding added. See the warning below. |

With `git` passed to `createJJ()`, `jj.init()` does the same as `jj.git.init()`.
Neither is safe on a Git repository that already has commits: `main` moves to a
new root commit and the earlier commits drop off the branch.

Storage-only mode is not a toy — the full change graph, oplog, revsets, and
conflicts work. What it lacks is Git objects, so no interop, no push/fetch,
and no commit hashes from Git.

**Clone warning:** `git.clone()` gives you fetched Git history plus `.jj/`
scaffolding, but running `init()` inside the clone creates a new root commit
and points `refs/heads/main` at it, leaving what you cloned off the branch.
Treat clones as git-level repos (drive them with isomorphic-git or the
`git.*` namespace); do jj-native work in repos you initialized yourself.

## On-disk layout

```text
repo/
├── .git/                      # Git objects — only with the git backend
└── .jj/
    ├── config.json            # persisted configuration
    ├── repo/
    │   ├── store/
    │   │   ├── graph.json     # change graph: stable IDs, parents, file snapshots
    │   │   └── bookmarks.json # bookmarks + remote-tracking state
    │   ├── op_log/
    │   │   └── oplog.jsonl    # operation log (one JSON op per line)
    │   ├── op_store/          # also: op_heads/, index/, submodule_store/
    │   └── conflicts/         # conflict descriptors (data, not markers)
    ├── store/
    │   └── tags.json          # tags; a { tags, tracked } envelope
    └── working_copy/          # current change pointer + tracked file state
```

The change graph, bookmarks, tags, and operation log are plain JSON, portable
across Node and browser filesystems. The file contents of each change are stored
in `graph.json`. Deleting `.jj/` de-jj-ifies a colocated repo; the Git history
stays.

## The backend layer

Architecture is porcelain over pluggable plumbing:

```text
your app → isomorphic-jj (change graph, oplog, revsets, conflicts)
              └─ backend interface
                   ├─ IsomorphicGitBackend   (default when `git` is passed)
                   └─ none                   (tests, no-Git mode)
```

The backend owns Git objects, refs, and the network (`fetch`/`push` demand
the `http` option and throw `NETWORK_NOT_AVAILABLE` without it). The
porcelain never touches Git internals directly, which is why the same code
runs against no backend at all.

## The working-copy model

The working copy is a change (`@`), and since v1.6 the library behaves like
jj proper: before `status()`, `describe()`, `diff()`, `read()`,
`file.list()`, and `file.search()` it **snapshots the working directory** —
walking the disk (skipping `.git`, `.jj`, `node_modules`) and reconciling
tracked state. Files your editor created, modified, or deleted out-of-band
are picked up; a deleted file is gracefully untracked. `status()` lists what
differs from the change's own snapshot, so its lists are empty again after
`describe()`; `diff()` compares with the parent.

```javascript
await jj.snapshot();                 // force one explicitly
const jj2 = await createJJ({ fs, dir, autoSnapshot: false }); // opt out
```

With `autoSnapshot: false` only `jj.write()`-tracked files exist as far as
the repo is concerned — useful for high-volume programmatic use where you
control every write.

## Workspaces: several working copies, one repo

```javascript
const ws = await jj.workspace.add({ path: '/abs/path/review', name: 'review', changeId });
await jj.workspace.list();
await jj.workspace.rename({ workspace: ws.id, newName: 'review-2' });
await jj.workspace.root({ workspace: 'review-2' });
await jj.workspace.updateStale();    // re-point workspaces at abandoned changes
await jj.workspace.forget({ id: ws.id });              // keeps the directory
await jj.workspace.remove({ id: other.id });           // deletes the directory
```

Pass an absolute `path`: a relative one is resolved against the process's current
directory, not the repo. `remove()` deletes the workspace's directory. If files
in it were added or changed, it throws `WORKSPACE_NOT_EMPTY`; `force: true` deletes
them too.

Repository data (`.jj/repo/`) is shared; each workspace directory gets its
own working-copy state plus `.git`/`.jj` marker files, mirroring the jj
CLI's layout.

## Sparse patterns

Sparse patterns limit which paths the repo tracks. Files outside them stay on
disk.

```javascript
await jj.sparse.set({ patterns: ['src/**'] });      // replace all patterns
await jj.sparse.add({ patterns: ['README.md'] });
await jj.sparse.remove({ patterns: ['README.md'] });
await jj.sparse.list();                             // ['src/**']
await jj.sparse.clear();                            // [] (reset() also restores the default)
```

## Events and background operations

The instance extends `EventTarget`. Lifecycle events come in `-ing`/`-ed`
pairs: `change:creating`/`change:created`, `change:updating`/`change:updated`,
`change:squashing`/`change:squashed`, `change:abandoning`/`change:abandoned`,
`change:unabandoning`/`change:unabandoned`, and
`workingcopy:switching`/`workingcopy:switched`. A merge driver that throws emits
`driver:failed`. The `-ing` forms are cancelable with `event.preventDefault()`,
which makes the operation throw `EVENT_CANCELLED`:

```javascript
const gate = (e) => {
  if (e.detail.message?.includes('WIP')) e.preventDefault();
};
jj.addEventListener('change:creating', gate);   // new({ message })
jj.addEventListener('change:updating', gate);   // describe({ message })
```

There are no `pre-commit`, `post-commit`, or `merge:conflict` events.

Node-only, `background.*` adds a work queue, file watching, and debounced
auto-snapshots (`background.start()`, `background.watch(dir, cb)`,
`background.enableAutoSnapshot({ debounceMs })`). Streaming reads/writes
(`readStream`/`writeStream`) are also Node-only.

## Errors

Everything throws `JJError` — `{ code, message, context, suggestion }`.
Match on `code` (`NOT_FOUND`, `ALREADY_EXISTS`, `INVALID_ARGUMENT`,
`NETWORK_NOT_AVAILABLE`, `UNSUPPORTED_OPERATION`, …); the `suggestion`
field usually tells you the fix outright.

Next: [History](/isomorphic-jj/history/) — the change graph you're now
storing, and how to query and rewrite it.
