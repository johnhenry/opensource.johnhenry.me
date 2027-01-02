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
  lockTimeout, // optional: default 60000 — ms to wait for another process, then LOCKED
  followHead,  // optional: default false — go on from commits made with Git, as jj does
});
```

A user given to `init()` wins over `author`, and an `onProgress` passed to one
call wins over the one here. `lockTimeout` counts all of the waiting, from 2.6.1 on also the time
that looking at the lock takes. `lockTimeout` and `followHead` need 2.4.0 or later; see
[Several processes](/isomorphic-jj/limitations/#several-processes) and
[After a commit made with Git](/isomorphic-jj/bookmarks-and-remotes/#after-a-commit-made-with-git).

The instance is stateful and scoped to `dir`; create one per repository.
Everything hangs off namespaces: `file.*`, `bookmark.*`, `tag.*`, `git.*`,
`workspace.*`, `operations.*`, `conflicts.*`, `config.*`, plus the core
methods (`describe`, `new`, `log`, …).

## Two init paths, three modes

| Call | What you get |
| --- | --- |
| `jj.init({ userName, userEmail })` | Storage-only: `.jj/` metadata, no Git objects. Fast, runs anywhere, no peers needed. |
| `jj.git.init({ userName, userEmail })` | Colocated: `.git/` + `.jj/`. Real commits on `describe()`; git CLI and jj tooling both work in the tree. |
| `jj.git.clone({ url, dir })` | A clone in `dir`, colocated and ready for `createJJ()`. See [below](#clone-a-repository). |

With `git` passed to `createJJ()`, `jj.init()` does the same as `jj.git.init()`.
In a Git repository that already has commits, the working copy becomes a new
change on top of the commit that is checked out, and no branch moves. See
[Existing repositories](/isomorphic-jj/migration-from-isomorphic-git/#existing-repositories).

Both throw `ALREADY_INITIALIZED` when there is a `.jj` already. `createJJ()`
alone opens a repository. An `init()` that failed or was stopped halfway can be called
again: it starts over.

Storage-only mode is not a toy — the full change graph, oplog, revsets, and
conflicts work. What it lacks is Git objects, so no interop, no push/fetch,
and no commit hashes from Git.

### Clone a repository

```javascript
const author = { name: 'You', email: 'you@example.com' };
const here = await createJJ({ fs, dir: '/work', git, http, author });
const { directory } = await here.git.clone({ url, dir: 'project' });   // /work/project

const jj = await createJJ({ fs, dir: directory, git, http });           // no init()
```

`/work` does not have to be a repository. If it is one, the clone gets its user;
otherwise it gets `author`. The working copy of the clone is a new change on top of
the commit that is checked out.

This needs 2.0.1 or later. In a clone made by 2.0.0 or earlier, `log()` and `write()`
throw `STORAGE_CORRUPT`. Call `jj.git.init({ userName, userEmail })` there once with
2.0.1 or later to complete it.

## On-disk layout

```text
repo/
├── .git/                      # Git objects — only with the git backend
└── .jj/
    ├── config.json            # persisted configuration
    ├── repo/
    │   ├── store/
    │   │   ├── graph.json     # change graph: stable IDs, parents, file snapshots
    │   │   ├── files/         # large and binary files, one copy per content
    │   │   └── bookmarks.json # bookmarks + remote-tracking state
    │   ├── op_log/
    │   │   └── oplog.jsonl    # operation log (one JSON op per line)
    │   ├── op_store/          # also: op_heads/, index/, submodule_store/
    │   ├── lock               # keeps processes apart (2.4.0)
    │   └── conflicts/         # conflict descriptors (data, not markers)
    ├── store/
    │   └── tags.json          # tags; a { tags, tracked } envelope
    └── working_copy/          # current change pointer + tracked file state
```

The change graph, bookmarks, tags, and operation log are plain JSON, portable
across Node and browser filesystems. The text files of each change are stored in
`graph.json`. Binary files and files over 1 MB are in `store/files/`, and
`graph.json` only refers to them. Once a repository has such a file or a symbolic
link, versions before 2.0.0 refuse to open it. Deleting `.jj/` de-jj-ifies a
colocated repo; the Git history stays.

Do not commit `.jj/`. `git.init()` adds it to `.gitignore`, and `createJJ()`
throws `TRACKED_METADATA` when Git tracks it, because its content could then come
from somebody else. If it is your own, `git rm -r --cached .jj` makes it open again
and leaves the files on disk; commit that. It throws `LINKED_METADATA` when `.jj`, or something in it, is
a symbolic link.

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
jj proper: before `status()`, `describe()`, `new()`, `diff()`, `read()`,
`file.list()`, `file.search()` and most other methods it **snapshots the working directory** —
walking the disk (skipping `.git`, `.jj`, `node_modules`, and what `.gitignore`
names) and reconciling tracked state. Files your editor created, modified, or deleted out-of-band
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

Ignored files belong to the working copy and not to a change, as in jj: they stay
on disk as they are when you check out another change. To put one in a change, use
`jj.write({ path, data, track: true })`. A symbolic link is recorded as a link, and
the files behind it are not part of the repository. The files of a submodule, or of
another Git repository in a subdirectory, are not recorded either.

When a snapshot cannot record something on disk, or a checkout leaves a file of
yours in place of the change's own, a warning names it and `status()` lists it in
`notRecorded`.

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
them too. It throws `NOT_A_WORKSPACE` when the directory does not lead back to this
repository, for example after you moved the repository. Then delete the directory
yourself and call `forget()`.

Repository data (`.jj/repo/`) is shared; each workspace directory gets its
own working-copy state plus `.git`/`.jj` marker files, mirroring the jj
CLI's layout.

## Sparse patterns

Sparse patterns limit the working copy to the files that match.

:::caution[This deletes files from disk]
From 2.4.0 on, `sparse.set()` and `sparse.remove()` delete the files that get outside the
patterns from disk, as jj does. Up to 2.3.0 they stayed. Before you set patterns, make sure
that no other program needs these files.
:::

```javascript
await jj.sparse.set({ patterns: ['src/**'] });      // replace all patterns
await jj.sparse.add({ patterns: ['README.md'] });
await jj.sparse.remove({ patterns: ['README.md'] });
await jj.sparse.list();                             // ['src/**']
await jj.sparse.reset();                            // [] = all files; clear() is the same
```

A pattern is a path, a directory with a slash at the end (`src/`), or has `*` and `**`.
`'src'` without the slash matches only a file of that name, so it deletes everything in `src`.

**No content is lost.** The working copy is recorded in the change first, with your edits and
with new files that are not ignored. A file is deleted only when a change has exactly its
content. `sparse.reset()`, wider patterns and `undo()` write the files again. `undo()`,
`redo()` and `operations.restore()` also delete files when they bring narrower patterns back.

These files stay on disk:

- ignored files, and with `autoSnapshot: false` every file that you did not track. An edit to a
  tracked file is recorded, and the file is deleted;
- a file that another program changed while the method ran. The result names it in `notRestored`;
- every `.gitignore`, unlike in jj.

While patterns are set:

- The change and its Git commits keep the files outside. `file.list()` does not show them.
- `write()`, `remove()`, `move()`, `restore()`, `merge()` and the methods that resolve a conflict
  throw `FILE_NOT_IN_SPARSE` for a file outside. `error.context.files` has the names.
- To read such a file, give the ID of the change: `read({ path, changeId })`. `'@'` or no
  `changeId` throws `FILE_NOT_IN_SPARSE`.
- What you put on disk outside the patterns is not recorded, and no method deletes it. If it is
  in the place of a file of the change when the patterns get wider, it stays there:
  `notRestored` and `status().notRecorded` name it.
- **Do not run `git add -A` or `git commit -a`.** Git does not know the patterns, and records the
  files outside as deleted.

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

`change:updating` is sent for a new description, by `describe()`, `amend()` and
`commit()`. It does not stop `new()`, `metaedit()` or `squash()`.

There are no `pre-commit`, `post-commit`, or `merge:conflict` events. The option `hooks` of
`createJJ()` never did anything, and prints a warning from 2.6.0 on.

Node-only, `background.*` adds a work queue, file watching, and debounced
auto-snapshots (`background.start()`, `background.watch(dir, cb)`,
`background.enableAutoSnapshot({ debounceMs })`). Streaming reads/writes
(`readStream`/`writeStream`) are also Node-only.

## Errors

Everything throws `JJError` — `{ code, message, context, suggestion }`.
Match on `code` (`CHANGE_NOT_FOUND`, `BOOKMARK_EXISTS`, `INVALID_ARGUMENT`, `LOCKED`,
`NETWORK_NOT_AVAILABLE`, `UNSUPPORTED_OPERATION`, …); the `suggestion`
field usually tells you the fix outright.

Next: [History](/isomorphic-jj/history/) — the change graph you're now
storing, and how to query and rewrite it.
