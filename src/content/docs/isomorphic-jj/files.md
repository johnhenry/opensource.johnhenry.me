---
title: "Files"
sidebar:
  order: 4
description: "Read, list, search, annotate, move, and remove files through the file.* namespace, in the working copy or in any change."
---

The `file.*` namespace mirrors `jj file`. Reads can target any change by its
full `changeId`; writes, moves, and removals act on the working copy.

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
change whose snapshot carries the file. It is not a line-by-line blame.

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

There is nothing to track or untrack: `file.track()` and `file.untrack()` throw
`UNSUPPORTED_OPERATION`. To limit which paths are tracked, use
[sparse patterns](/isomorphic-jj/repositories/#sparse-patterns).

Next: [Bookmarks & remotes](/isomorphic-jj/bookmarks-and-remotes/).
