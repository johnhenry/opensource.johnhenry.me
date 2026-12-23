---
title: "History"
sidebar:
  order: 3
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

`log()`, `show()`, `status()` return both. Reference changes by their full
32-character `changeId`. A prefix works only inside `change_id(prefix)`.

## log() and show()

```javascript
await jj.log();                          // default revset: all()
await jj.log({ revset: 'mine()', limit: 10 });
await jj.log({ count: true });           // a number instead of the entries
await jj.show({ change: changeId });     // one change; the argument is `change`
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
| Selectors | `@`, a full change ID, `all()`, `none()`, `root()`, `visible_heads()`, `builtin_log()` (v0.44) |
| Filters | `author(x)`, `author_name/email(x)`, `committer*(x)`, `description(x)`, `subject(x)`, `mine()`, `empty()`, `file(pattern)`, `conflicted()`, `signed()`, `divergent()`, `tracked()`, `untracked()` |
| Navigation | `@-`, `@--`, `@+`, `@++`, `parents(x)`, `children(x)`, `first_parent(x)`, `first_ancestors(x)` |
| Graph | `ancestors(x[, depth])`, `descendants(x[, depth])`, `roots(x)`, `heads(x)`, `latest(x, n)`, `reachable(x)`, `connected(a, b)`, `common_ancestor(a, b)`, `fork_point(x)`, `merge_point(x)`, `diverge_point(a, b)`, `range(a..b)` |
| Merges/forks | `merge()`, `merges()`, `forks()` |
| Time | `last(n)`, `last(7d)`, `last(24h)`, `since(date)`, `between(a, b)` |
| Names | `bookmark(name)`, `bookmarks([pat])`, `tags([pat])`, `remote_tags([pat])`, `remote_branches([pat])` |
| Resolution | `change_id(prefix)`, `commit_id(prefix)`, `exactly(x, n)`, `present(x)`, `coalesce(a, b, …)` |
| Sets | `x & y`, `x \| y`, `x ~ y`, `(grouping)` |

### Which arguments each form takes

- A bare change-ID **prefix** is not a selector (`INVALID_REVSET`). Write
  `change_id(prefix)`, which also works inside `ancestors()` and `parents()`.
- `descendants()`, `range()`, `common_ancestor()`, `diverge_point()`, and
  `connected()` do not evaluate sub-expressions: they take full change IDs only.
  `descendants(@-)`, `range(@-..@)`, and `descendants(root())` all throw.
- `connected(a, b)` throws `INVALID_CHANGE_ID` even with full IDs.

### Where this diverges from real jj — read before relying on revsets

- **`file(pattern)` matches snapshots, not modifications.** Every change
  whose file snapshot *contains* a matching path is returned — i.e. every
  change carrying the file, not just the ones that touched it. Real jj's
  `files()` matches modifications. Intersect with other filters when you
  need precision.
- **Duration and date forms do not work yet.** `last(7d)`, `last(24h)`,
  `since(...)`, and `between(...)` match nothing in the current release, with or
  without a Git backend. Count-based `last(n)` works.
- **`empty()` is tree-based** and effectively meaningless in storage-only
  mode (every change matches the placeholder tree).
- **`git_refs()` / `git_head()` still evaluate here but are deprecated** —
  real jj removed them in v0.43. Use `bookmarks()`/`tags()`/`@`.
- Anything not in the table above (real jj's `::`/`..` operators as infix
  syntax, templates) isn't supported; ranges are spelled `range(a..b)`.

## diff()

```javascript
await jj.diff();                                   // parent of @ vs @
await jj.diff({ from: idA, to: idB });
await jj.diff({ paths: ['src/auth.js'] });         // exact paths, not globs
// → { from, to, files: [{ path, status, fromContent, toContent }] }
```

`status` is `added`, `modified`, or `deleted`. There is no patch text or line
count; compare `fromContent` and `toContent` yourself. After `jj.write()`, call
`jj.snapshot()` or `describe()` first, or the edit does not show.

## Editing history

```javascript
await jj.edit({ changeId });        // make any change the working copy
await jj.amend({ message });        // rewrite it; descendants auto-rebase
await jj.squash({ into: id });      // default: @ into its parent
await jj.split({ changeId, description1, description2 }); // adds an empty child
await jj.rebase({ changeId, newParent });
await jj.abandon({ changeId });     // defaults to @; marks it abandoned
await jj.unabandon({ changeId });
await jj.duplicate({ changeId });   // same content, fresh change ID
await jj.parallelize({ changes: [a, b, c] });  // stack → siblings
await jj.absorb();                  // route @'s edits into the ancestors that own those lines (cannot be undone)
```

Pass `changeId` to `abandon()`: a `revision` argument is ignored and `@` is
abandoned instead. `split()` does not divide files yet; path arguments such as
`paths1` are not read, and the files stay with the first change.

The auto-rebase is **graph-level**: descendants keep their change IDs and
parent links, and Git commits are regenerated — but each change's own file
snapshot is its own. Editing a parent's file doesn't rewrite the copy a
descendant's snapshot carries; read a file *at* the change you care about
(`read({ path, changeId })`) rather than assuming content flowed downstream.

### Moving, restoring, and reverting

```javascript
await jj.prev();                       // edit the parent of @
await jj.next();                       // edit the first child of @
await jj.restore({ from: changeId, paths: ['src/auth.js'] }); // copy files into @
await jj.revert({ revision: changeId });    // new change that undoes one (was backout())
await jj.sign({ revision: changeId, backend: 'ssh', key: 'KEY_ID' });
await jj.unsign({ revision: changeId });
await jj.stats();                      // counts of changes, authors, files, bookmarks
```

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
reflog archaeology. Not every operation can be reversed yet:

- `undo()` does not move bookmarks or tags back. Use `operations.revert()` to
  invert one bookmark or tag move.
- Neither `undo()` nor `operations.restore()` brings back files rewritten by
  `merge()` or `absorb()`.

```javascript
await jj.undo();                                  // roll back the last operation
await jj.redo();                                  // progressively re-apply (jj v0.33)
await jj.operations.list({ limit: 20 });
await jj.operations.show({ operation: opId });
await jj.operations.diff({ from: opA, to: opB }); // repo-state diff between ops
await jj.operations.restore({ operation: opId }); // jump the repo back wholesale
await jj.operations.revert({ operation: opId });  // apply the INVERSE of one op
const past = await jj.operations.at({ operation: opId });
await past.log({ revset: 'all()' });              // read-only time travel
await jj.operations.abandon({ operation: opId }); // drop one op from the log
```

Division of labor: `undo()` restores the working copy, files, and conflict
state of the previous operation, within the limits above. For surgically
reversing one non-commit operation (say, a bookmark move) without disturbing
later work, use `operations.revert()`. Change-level evolution — how one change
was rewritten
over time — is `obslog({ changeId })`.

## Conflicts are data

`merge({ source })` three-way-merges the source change's files into the
working copy. On collision it does **not** throw and does not block — it
records structured conflicts and keeps going:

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

Note `merge({ source })` is a *content* merge — it doesn't create a
two-parent change. For a true merge node in the graph, do what jj does
(`jj new A B`): `await jj.new({ parents: [a, b], message: 'Merge' })`. Unlike
jj, the new change starts with the first parent's files only, so run
`merge({ source: b })` as well to bring in the other side. The `merge()` revset
finds only changes with two parents.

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
