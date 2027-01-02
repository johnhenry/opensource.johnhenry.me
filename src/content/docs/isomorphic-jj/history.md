---
title: "History"
sidebar:
  order: 3
description: "Changes vs commits, log and revsets (including divergences from real jj), diff, history editing, the operation log, and first-class conflicts."
---

History here is a graph of *changes*, not commits. A change's ID is stable
for its whole life; the Git commit behind it is disposable and regenerated
on every rewrite. Everything on this page operates on that graph.

## Changes vs commits

| | Change ID | Commit ID |
| --- | --- | --- |
| Assigned | at creation, once | per Git materialization |
| Survives amend/squash/rebase | yes | no |
| What you reference in code | always | almost never |

`log()`, `show()`, `status()` return both. In code that keeps a reference, use the full
32-character `changeId`.

### Name a change

From 2.1.0 on, methods that take a change take any name for one:

```javascript
await jj.edit({ changeId: '@-' });               // a revset that gives one change
await jj.show({ change: 'main' });               // a bookmark or a tag
await jj.diff({ from: '3627aedd', to: '@' });    // the beginning of a change or commit ID
```

A tag wins over a bookmark with the same name, as in jj. A revset that gives several
changes, or none, throws an error. From 2.1.1 on, these names work inside a revset too:
`log({ revset: 'main | @' })`, `main-`. Before 2.1.0, most methods took full IDs only.

## log() and show()

```javascript
await jj.log();                          // default revset: all()
await jj.log({ revset: 'mine()', limit: 10 });
await jj.log({ limit: 10, offset: 10 }); // the next ten (2.5.0)
await jj.log({ count: true });           // a number instead of the entries
await jj.show({ change: changeId });     // one change, with its children and bookmarks
await jj.show();                         // the working copy (2.5.0)
```

Each entry: `{ changeId, commitId, parents, description, author, … }`. `show()`
returns no diff; use `diff()` for that. `log()` also returns abandoned changes,
marked `abandoned: true`, so filter them out if you do not want them.

## Revsets

Every `revset` parameter takes the query language. Since 1.7.0 it's a real
tokenizer/parser/AST — nesting (`roots(ancestors(x))`; see the exceptions
below), parentheses, quote-aware arguments, `&`/`|`/`~` with actual precedence.

| Category | Functions |
| --- | --- |
| Selectors | `@`, a tag, a bookmark, a change or commit ID or its beginning, `all()`, `none()`, `root()`, `visible_heads()`, `builtin_log()` (v0.44) |
| Filters | `author(x)`, `author_name/email(x)`, `committer*(x)`, `description(x)`, `subject(x)`, `mine()`, `empty()`, `file(pattern)`, `conflicted()`, `signed()`, `divergent()`, `tracked()`, `untracked()` |
| Navigation | `@-`, `@--`, `@+`, `@++`, `parents(x)`, `children(x)`, `first_parent(x)`, `first_ancestors(x)` |
| Graph | `ancestors(x[, depth])`, `descendants(x[, depth])`, `roots(x)`, `heads(x)`, `latest(x, n)`, `reachable(x)`, `connected(x)`, `common_ancestor(a, b)`, `fork_point(x)`, `merge_point(x)`, `diverge_point(a, b)`, `range(a..b)` |
| Merges/forks | `merge()`, `merges()`, `forks()` |
| Time | `last(n)`, `last(7d)`, `last(24h)`, `since(date)`, `between(a, b)` |
| Names | `bookmark(name)`, `bookmarks([pat])`, `tags([pat])`, `remote_tags([pat])`, `remote_branches([pat])` |
| Resolution | `change_id(prefix)`, `commit_id(prefix)`, `exactly(x, n)`, `present(x)`, `coalesce(a, b, …)` |
| Sets | `x & y`, `x \| y`, `x ~ y`, `(grouping)` |

### Which arguments each form takes

- A tag, a bookmark or the beginning of an ID works without a function around it, from
  2.1.1 on, and also inside `ancestors()` and `parents()`. A `-` or `+` inside a name
  belongs to it. Before 2.1.1, write `bookmark(name)` and `change_id(prefix)`.
- `descendants()`, `range()`, `common_ancestor()`, and `diverge_point()` take
  revsets as arguments: `descendants(@-)`, `range(@-..@)`.
- `descendants(x)` does not include `x` itself; real jj includes it.
- **Ranges** take any revset on their sides, from 2.3.0 on: `main..@` has `@` and all below it,
  without `main` and all below `main`. `main..` has every change that is not `main` or below
  it, also the abandoned ones. `main::@` has both and all changes on a way between them, `main::`
  has `main` and all above it, and `::main` has `main` and all below it. Put a side with `&`, `|` or `~` in
  parentheses: `(a | b)..@`.
- `~x` has all changes but `x`, from 2.3.0 on. Quotes name a bookmark or tag with special
  characters: `"a & b"-`.
- `connected(x)` gives the changes of `x` and those between them, from 2.1.0 on. The
  older `connected(a, b)` is deprecated: it answers yes or no, so `log()` cannot use it.

### Where this diverges from real jj — read before relying on revsets

- **`file(pattern)` matches snapshots, not modifications.** Every change
  whose file snapshot *contains* a matching path is returned — i.e. every
  change carrying the file, not just the ones that touched it. Real jj's
  `files()` matches modifications. Intersect with other filters when you
  need precision.
- **`git_refs()` / `git_head()` still evaluate here but are deprecated** —
  real jj removed them in v0.43. Use `bookmarks()`/`tags()`/`@`.
- Before 2.4.0, `empty()` matched every change. Before 2.3.0, `a..b` did not work with `@`,
  and there was no `::`.
- Anything not on this page, such as real jj's `mutable()` or `files()`, throws
  `INVALID_REVSET`.

## diff()

```javascript
await jj.diff();                                   // parent of @ vs @
await jj.diff({ from: idA, to: idB });
await jj.diff({ paths: ['src/auth.js'] });         // exact paths, not globs
// → { from, to, files: [{ path, status, fromContent, toContent }] }
```

`status` is `added`, `modified`, or `deleted`. There is no patch text or line
count; compare `fromContent` and `toContent` yourself.

## Editing history

```javascript
await jj.edit({ changeId });        // make any change the working copy
await jj.amend({ message });        // rewrite it; descendants auto-rebase
await jj.squash({ into: id });      // default: @ into its parent
await jj.split({ changeId, description1, description2, paths: ['src'] }); // src stays, the rest goes on top
await jj.rebase({ changeId, newParent });
await jj.abandon({ changeId });     // defaults to @; takes its work out of the changes above
await jj.abandon({ changeId, restoreDescendants: true });  // leaves their files as they are
await jj.unabandon({ changeId });
await jj.duplicate({ changeId });   // same content, fresh change ID
await jj.duplicate({ changes: [a, b], destination: 'main' });  // copies on top of main (2.4.0)
await jj.parallelize({ changes: [a, b, c] });  // stack → siblings
await jj.absorb();                  // route @'s edits into the ancestors that own those lines
```

`abandon()` takes the change as `changeId`, `change`, or `revision`. Pass an
object: `abandon('<id>')` throws `INVALID_ARGUMENT`.

**Check that the ID is there.** From 2.2.0 on, a misspelt option such as `abandon({ id })`
throws `INVALID_ARGUMENT`; before, it abandoned the working copy. But
`abandon({ changeId: undefined })` still abandons the working copy, as `abandon()` does. The
same goes for the other methods that work on `@` when no change is named, such as
`squash()`, `restore()` and `describe()`.

A file that the abandoned
change added goes from the changes above it, and from the disk if the checked-out
change is one of them; `undo()` brings it back. A change above that edited the same
lines keeps its own version.

`split()` divides the files from 2.3.0 on. `paths` names the files and directories for the
first part, without patterns, and the second part gets the rest. Without `paths`, the first
part has everything and the second does nothing. The first part keeps the change ID.
Bookmarks, the working copy and the changes above go onto the second part, as in jj.

`rebase()` moves the whole change. It ignores `paths`, without an error: to move some of the
files only, `split()` the change first, and rebase one of the two.

**An edit reaches the changes above.** Descendants keep their change IDs and parent
links, get the same edit, and get new Git commits. Where a descendant edited the
same lines, its own version stays, and the result names it in `keptVersions`:
`[{ changeId, path }]`. If you had pushed any of these changes, the
remote rejects the next push until you use `force: true`.

`squash()` and `rebase()` put edits to different lines of a file together. When both
sides edited the same lines, they record a conflict and return it in `conflicts`.

### Moving, restoring, and reverting

```javascript
await jj.prev();                       // edit the parent of @
await jj.next();                       // edit the first child of @
await jj.restore({ from: changeId, paths: ['src/auth.js'] }); // copy files into @
await jj.restore({ from: changeId, removeExtra: true });      // the same files as there (2.3.0)
await jj.revert({ revision: changeId });    // new change that undoes one (was backout())
await jj.sign({ revision: changeId, backend: 'ssh', key: 'KEY_ID' });
await jj.unsign({ revision: changeId });
await jj.stats();                      // counts of changes, authors, files, bookmarks
```

`restore()` brings back the files that the source has. It keeps files that the source does
not have, unlike jj. With `removeExtra: true`, from 2.3.0 on, it removes them; ignored files
stay, and `undo()` brings the removed ones back. `paths` takes names of files: a directory
in it restores nothing, and there is no error. Without `to` it changes the working copy. With `to`,
from 2.1.1 on, it changes that change, and the ones above it follow.

`sign()` records signature metadata so `signed()` can find the change. It does
not create or verify a cryptographic signature.

`jj.metaedit()` changes a change's metadata without touching its files:

```javascript
await jj.metaedit({
  revision: changeId,
  author: { name: 'Bea', email: 'bea@example.com' },
  message: 'New description',
});
```

`jj.converge({ changeId })` resolves a divergent change (one change ID with
several visible copies). It throws `NOT_DIVERGENT` otherwise, and nothing in the
library creates divergence on its own yet.

### Bisect

```javascript
let state = await jj.bisect.start({ good: goodChangeId, bad: badChangeId });
while (!state.found) {
  await jj.edit({ changeId: state.current });   // bisect does not move @ for you
  state = (await testsPass()) ? await jj.bisect.good() : await jj.bisect.bad();
}
console.log(state.firstBad);
await jj.bisect.reset();
```

`testsPass()` is your own check. `bisect.skip()` passes over a change you cannot
test, and `bisect.status()` returns the current state.

## The operation log: undo anything

Mutating calls such as `describe()`, `new()`, and a bookmark move append to
`.jj/repo/op_log/oplog.jsonl`. That gives you repo-wide history, not per-ref
reflog archaeology. `undo()` brings back files changed with `write()` and
`remove()` byte for byte, and also reverts bookmarks, tags, workspaces, sparse
patterns and Git remotes. From 2.2.0 on, `undo()`, `redo()` and `operations.restore()` also
bring back which files are executable, except for operations that an older version recorded.

An edit made directly on disk is not an operation of its own. `undo()` of the `snapshot()` or
`describe()` that recorded it leaves it on disk, and so does `operations.restore()` to the
last operation before it. It goes when you go back one operation further. To take back each
edit by itself, make it with `write()` and `remove()`.

`undo()` throws `CANNOT_UNDO` and changes nothing:

- for `git.fetch()`, `git.push()`, `git.clone()`, `git.export()`,
  `workspace.remove()`, `operations.abandon()`, and the operation that made the
  repository;
- for operations that 1.15.0 or earlier recorded without what they replaced, for
  example a bookmark move, or a change to a large or binary file.

`operations.restore()` still goes back past the operations in the first group, and
past an old bookmark move. A file over 2 GiB cannot be recorded; keep it outside
the repository.

```javascript
await jj.undo();                                  // roll back the last operation; call it again for more
await jj.redo();                                  // take back the last undo(); call it again for more
await jj.operations.list({ limit: 20 });
await jj.operations.show({ operation: opId });
await jj.operations.diff({ from: opA, to: opB }); // repo-state diff between ops
await jj.operations.restore({ operation: opId }); // jump the repo back wholesale
await jj.operations.revert({ operation: opId });  // apply the INVERSE of one op
const past = await jj.operations.at({ operation: opId });
await past.log({ revset: 'all()', limit: 5 });    // the changes as they were then
await jj.operations.abandon({ operation: opId }); // drop one op from the log
```

Division of labor: `undo()` reverts the last operation, and changes that the
operation created disappear from `log()`; `redo()` shows them again. When another
operation came after the `undo()`, `redo()` throws `NOTHING_TO_REDO` and changes nothing.
`commit()` is one operation, so one `undo()` takes it back.

`operations.revert()` takes back one operation and keeps what came after it. From 2.3.0 on
that works for changes too, such as a `describe()`, `squash()` or `abandon()`, and not only
for bookmarks and tags. It throws `CANNOT_REVERT` and changes nothing when a later operation
changed the same thing again, for `undo()` and `redo()`, and for operations that changed only
files on disk, workspaces, sparse patterns or Git remotes.

`operations.at().log()` takes the options of `log()` and shows the past state from 2.5.0 on.
Before, it gave the changes as they are now.

`obslog({ changeId })` lists the operations in which a change was the working copy or a head,
the newest one first.

## Conflicts are data

`merge({ source })` three-way-merges the source's files into the working copy.
`source` is a change ID, a bookmark name, or a revset for one change. It needs a common ancestor in
`log()`, which fetched work does not have: see
[Bring in work from a remote](/isomorphic-jj/bookmarks-and-remotes/#bring-in-work-from-a-remote).
On collision it does **not** throw and does not block — it records structured conflicts and keeps going:

```javascript
const preview = await jj.merge({ source, dryRun: true });  // what would conflict?
const result  = await jj.merge({ source });                // { conflicts: [...] }

await jj.new({ message: 'other work' });   // carry on regardless

const conflicts = await jj.conflicts.list();      // { conflictId, path, type, sides }
await jj.conflicts.markers({ conflictId });       // git-style <<<< ==== >>>> text
await jj.conflicts.resolve({ conflictId, strategy: 'theirs' });  // or 'ours' | 'union'
await jj.conflicts.resolve({ conflictId, resolution: 'merged content' });
await jj.conflicts.resolveAll({ strategy: 'ours', filter: { path: '*.json' } });
await jj.conflicts.markResolved({ conflictId });  // you fixed the file yourself
```

After a `merge()`, `'ours'` is the working copy and `'theirs'` the source, and `'union'` puts the text of both
together. When one side deleted the file, picking that side deletes it, and `'union'` throws
`INVALID_STRATEGY`. `resolution` is the content of the file, except for the words `'ours'`,
`'theirs'` and `'union'`, which pick the side like `strategy`. For a file with just that word,
pass bytes. All this is so from 2.4.0 on. A side that does not have the file is missing in `sides`.

A conflict of type `path`, between a file and a directory, has no markers, and `markers()`
throws `INVALID_CONFLICT_TYPE`. Resolve it with `'ours'` or `'theirs'`.

Note `merge({ source })` is a *content* merge — it doesn't create a
two-parent change. For a true merge node in the graph, do what jj does
(`jj new A B`): `await jj.new({ parents: [a, b], message: 'Merge' })`. It has the
files of all parents, and returns `conflicts` where they differ. The `merge()`
revset finds only changes with two parents. `git.export()` and `git.push()` print a
warning when a commit still has the markers of an unresolved conflict.

### Merge drivers

Structured files can dodge conflicts entirely via merge drivers. Five are
exported:

```javascript
import { jsonDriver, packageJsonDriver, yamlDriver, markdownDriver,
         getBuiltInDrivers } from '@johnhenry/isomorphic-jj';

jj.mergeDrivers.register({ '*.json': jsonDriver });
jj.mergeDrivers.register(getBuiltInDrivers());   // package.json, JSON, YAML, Markdown
jj.mergeDrivers.list();                          // registered patterns
jj.mergeDrivers.unregister('*.json');

await jj.merge({ source, drivers: { '*.md': markdownDriver } });  // this merge only
```

A driver of your own is a function, or
`{ merge, accepts, timeout, strict }`. It receives `{ content: { base, ours,
theirs }, path }` and returns `{ content, hasConflict }`. It has 5 seconds by
default. If it throws or times out, the default three-way merge runs and a
`driver:failed` event fires; with `strict: true` the error is thrown.

Next: [Bookmarks & remotes](/isomorphic-jj/bookmarks-and-remotes/) to give
changes names the outside world can see.
