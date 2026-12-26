---
title: "CLI"
sidebar:
  order: 7
description: "The isojj command: how to run it, its commands and flags, and which flags do not work yet."
---

`isojj` is a thin wrapper over the library. A command name is a method name
(`log`, `describe`, `bookmark.set`, `bisect.start`), and `--key value` flags
become that method's arguments.

## Running it

Before 1.15.0, `isojj` started through `npx`, a global install, or
`node_modules/.bin` exits 0 and does nothing, because those are symlinks. There,
run the script with `node`:

```sh
npm install @johnhenry/isomorphic-jj isomorphic-git
alias isojj="node $PWD/node_modules/@johnhenry/isomorphic-jj/bin/isojj.js"

isojj version
isojj help
```

Since 1.15.0 it also runs through `npx`. Give both package names, because
`isomorphic-git` is a peer dependency:

```sh
npx -p @johnhenry/isomorphic-jj -p isomorphic-git isojj help
```

## A session

```sh
mkdir demo && cd demo
isojj init --userName Alice --userEmail alice@example.com
echo hello > a.txt
isojj describe -m "First change"
isojj new -m "Second change"
isojj log --limit 5
isojj status
isojj diff
isojj file.search --pattern hello
isojj bookmark.list --json
isojj undo
```

Like git and jj, it searches the current directory and its parents for `.jj/`.
Run `init` in a new directory, not in a Git repository that already has commits
([why](/isomorphic-jj/migration-from-isomorphic-git/#existing-repositories)).

## Flags

| Flag | Meaning |
| --- | --- |
| `--dir <path>` | Repository directory (default: current directory) |
| `--json` | Print the raw result as JSON |
| `-m`, `--message` | Description for `describe`, `new`, `commit` |
| `-r`, `--revision` | Target revision, for commands whose method reads `revision` |

One positional argument is read as the message for `describe`, `new`, and
`commit`, the revset for `log`, and the path for `file.*`, `read`, and `remove`.

## Flags to avoid

`isojj help` lists some flags that do not work in the current release:

| Instead of | Use |
| --- | --- |
| `edit --revision <id>` (fails) | `edit --changeId <id>` |
| `abandon --revision <id>` (abandons `@`) | `abandon --changeId <id>` |
| `diff --revision <id>` (ignored) | `diff --from <id> --to <id>` |
| `bookmark.set --name n --to <id>` (fails) | `bookmark.set --name n --changeId <id>` |

`<id>` is a full 32-character change ID; `isojj log --json` prints them.
`tag.set --changeId @` stores the text `@`, so pass an ID there too.
