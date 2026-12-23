---
title: "Component reference"
description: "Every prop of fileable's Dir, File and Rm, plus the two example primitives."
sidebar:
  order: 2
---

`Dir`, `File` and `Rm` are ordinary functions. Use them as JSX (`<File name="a.txt">…</File>`) or call them
(`File({ name: "a.txt" })`). The lowercase tags `<dir>`, `<file>` and `<rm>` are reserved and throw. Any other
lowercase tag is markup, turned into text inside the `File` that contains it.

An invalid value for `encode`, `decode`, `join`, `onConflict`, `kind`, `onMissing` or `base64` throws. A misspelled
prop *name* is not checked: `onconflict="skip"` or `as="zip"` is silently ignored.

## `Dir`

| Prop | What it does |
| --- | --- |
| `name` | The directory's path segment. Required at the root and inside another `Dir`. |
| `from` | A glob. One child file per match, keeping the subdirectory structure below the glob's fixed prefix. |
| `src`, `decode` | Decode an existing archive (`decode="zip"` or `"wbn"`) into child files. They must be used together. A child you write with the same `name` replaces the decoded entry. |
| `decodeLimits` | Size limits for that decode: `maxBytes`, `maxEntries`, `maxEntryBytes`, `maxRatio`. See [Security model](/fileable/security/). |
| `encode` | `"loose"` (default), `"zip"` or `"wbn"`. A container can't be nested in another or switched back to loose inside one. |
| `mode` | Octal permission string. |

```tsx
<Dir name="remixed" src="site.wbn" decode="wbn">
  <File name="contact.html">New page</File>
  <File name="index.html">Replaces whatever was in the archive</File>
</Dir>
```

## `File`

| Prop | What it does |
| --- | --- |
| `name` | The file name. Not needed for a `File` nested inside another `File`, whose content is inlined into the parent. |
| `src` | A local path, `http(s)://` URL, `ipfs://<cid>/<path>`, `env://VAR_NAME`, or a `Promise` of one. A local `.js`/`.ts` module is imported and its default export used as a tree. |
| `base64` | Base64 content, decoded to bytes. |
| `cmd` | A shell command whose stdout is the content. Needs `allowExec` / `--allow-exec`. |
| `doctype` | `"html"` or `"markdown"`: the format `linkTo()` produces inside this file. It does not add a `<!DOCTYPE>`. |
| `join` | How nested `File` fragments are combined: `"concat"` or `"dom-merge"` (merges the pages' `<head>`s). |
| `onConflict` | What to do with a file that already exists from outside this build: `"replace"` (default), `"append"`, `"prepend"`, `"skip"`, `"error"`. Loose output only. |
| `symlink` | A path, or another `File` element in the tree. |
| `mode` | Octal permission string, such as `"755"`. |

When a `File` has several content sources they are combined in this order: `base64`, `src`, `cmd`, children.
Binary content from `src`, `cmd` or `base64` is written byte for byte.

## `Rm`

| Prop | What it does |
| --- | --- |
| `target` | A glob, relative to the enclosing `Dir`. Supports `!` negation. |
| `kind` | `"file"` (default), `"dir"` or `"any"`. A matched directory is removed **recursively** unless `emptyOnly` is set. |
| `emptyOnly` | Only remove a directory if it is empty; a non-empty one fails the build. |
| `onMissing` | `"ignore"` (default), `"warn"` or `"error"` when nothing ends up removed. |
| `deletable` | `(file, { path, pattern }) => boolean` (or a promise), called for each match. `file` has `size`, `isDirectory`, `isFile` and `mtime`, or is `null` if the match is already gone. |

```tsx
<Rm
  target="*.log"
  deletable={(file) => file !== null && Date.now() - file.mtime.getTime() > 7 * 24 * 60 * 60 * 1000}
/>
```

## Two outputs on one path

Two artifacts that resolve to the same path throw, as do paths that differ only in case or Unicode normalization.

A loose build that fails partway through writing is not rolled back. The lock file is written only when the whole
build succeeds, so the next run rewrites what was left behind.

## Example primitives

`<IPFS name src="ipfs://…">` and `<MarkdownHTML name src>` (which converts the loaded Markdown to HTML) are exported
as worked examples of adding a tag. The repository README's
[Adding a new tag](https://github.com/johnhenry/fileable#adding-a-new-tag) walks through them.
