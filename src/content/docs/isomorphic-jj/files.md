---
title: "Files"
sidebar:
  order: 4
description: "Read, list, search, annotate, move, and remove files through the file.* namespace, in the working copy or in any change."
---

The `file.*` namespace mirrors `jj file`. Reads can target any change
with `changeId`, which takes any [name for it](/isomorphic-jj/history/#name-a-change); writes, moves, and removals act on the working copy.

## Read and list

```javascript
await jj.file.show({ path: 'README.md' });                 // same as jj.read()
await jj.file.show({ path: 'README.md', changeId });       // as it was in that change
await jj.file.list();                                      // ['README.md', '.gitignore', …]
await jj.listFiles({ changeId });                          // files in one change
await jj.cat({ path: 'README.md' });
```

## Search and annotate

```javascript
await jj.file.search({ pattern: 'TODO' });
// → [{ path, lineNumber, line }]
await jj.file.search({ pattern: 'TODO', changeId, nameOnly: true });  // → ['src/a.js']
await jj.file.search({ pattern: 'a.b', kind: 'substring' });          // literal, not regex

await jj.file.annotate({ path: 'src/a.js' });
// → [{ lineNumber, changeId, author, timestamp, content }]
```

`annotate()` follows first parents and attributes every line to the nearest
change whose snapshot carries the file. It is not a line-by-line blame: with the default
change, that is always the working copy.

## Write, move, remove

```javascript
await jj.file.write({ path: 'notes.txt', data: 'hello' });   // same as jj.write()
await jj.file.move({ from: 'notes.txt', to: 'docs/notes.txt' });
await jj.file.remove({ path: 'docs/notes.txt' });
await jj.file.chmod({ path: 'run.sh', mode: 0o755 });        // Node only
```

`write()` creates parent directories. `status()` and `diff()` show the edit at
once. It becomes part of what `read({ path, changeId })` returns for the current
change on the next `snapshot()`, `describe()`, or `new()`.

**Ignored files:** `write()` of a name in `.gitignore` that the change does not
track writes to disk only. With `track: true` the file is in the change too, and in
its commit. `move()` to an ignored name takes the file out of the change, with a warning,
unless you pass `track: true`. An ignored file that you move to a name that is not ignored
gets into the change; a warning says so.

**Links and special paths:** a path behind a linked directory, outside the
repository, or in `.git` or `.jj` throws `INVALID_PATH`, and so does writing through
a link that leads out of the repository. Writing a file where there is a directory, or below a
file, throws `INVALID_PATH` too.

Otherwise there is nothing to track or untrack: `file.track()` and `file.untrack()` throw
`UNSUPPORTED_OPERATION`. To limit the working copy to some paths, use
[sparse patterns](/isomorphic-jj/repositories/#sparse-patterns). These delete the other files
from disk.

Next: [Bookmarks & remotes](/isomorphic-jj/bookmarks-and-remotes/).
