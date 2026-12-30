---
title: "CLI"
sidebar:
  order: 7
description: "The isojj command: how to run it, its commands and flags, and how to name a change."
---

`isojj` is a thin wrapper over the library. A command name is a method name
(`log`, `describe`, `bookmark.set`, `bisect.start`), and `--key value` flags
become that method's arguments.

## Running it

Install it globally, together with its peer dependency `isomorphic-git`:

```sh
npm install -g @johnhenry/isomorphic-jj isomorphic-git
isojj help
```

Or run it without installing. Give both package names:

```sh
npx -p @johnhenry/isomorphic-jj -p isomorphic-git isojj help
```

This needs 1.15.0 or later. Earlier releases started this way exit 0 and do
nothing.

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
`init` also works in a Git repository that already has commits
([how](/isomorphic-jj/migration-from-isomorphic-git/#existing-repositories)). In a
directory that has a `.jj`, it prints `ALREADY_INITIALIZED` and exits with 1.

## Flags

| Flag | Meaning |
| --- | --- |
| `--dir <path>` | Repository directory (default: current directory) |
| `--json` | Print the raw result as JSON |
| `-m`, `--message` | Description for `describe`, `new`, `commit` |
| `-r`, `--revision` | Target revision, for commands whose method reads `revision` |

One positional argument is read as the message for `describe`, `new`, and
`commit`, the revset for `log`, and the path for `file.*`, `read`, and `remove`.

## Naming a change

A change is named by its ID, which `isojj log --json` prints, or by the beginning of
it, a tag, a bookmark, or a revset such as `@` or `@-`:

```sh
isojj edit --revision @-
isojj diff --revision @-
isojj abandon --revision 3627aedd           # the beginning of an ID
isojj bookmark.set --name main --to @-     # create; bookmark.move moves it
isojj tag.set --name v1.0.0 --changeId @
```

`show` has its own flag: `isojj show --change @-`.

Do not forget the flag: from 2.2.0 on, `isojj abandon <id>` stops with an error. Before, it
ignored the ID and abandoned the working copy.
