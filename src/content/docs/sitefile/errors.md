---
title: "Error codes"
description: "Every sitefile error code, what it means, and the form errors take on the command line, with --json and in the library."
sidebar:
  order: 7
---

The command line prints a failure as `error[E_CODE]: message`, with the file, line and column when there is one, and
exits with `1`. A usage error (`E_USAGE`) exits with `2`. With `--json`, the failure is also printed on stdout:

```json
{
  "error": {
    "code": "E_BROKEN_LINK",
    "message": "Sitefile:6:1: CHECKLINKS: 2 broken links:\n  /team/Ada.html:7: /nope.html (not found: /nope.html)\n  /team/Grace.html:7: /nope.html (not found: /nope.html)",
    "span": { "file": "Sitefile", "line": 6, "column": 1 },
    "needs": null
  }
}
```

`needs` names the flag that would allow a refused plugin, tool or host. In the library the same fields are on
[`SitefileError`](/sitefile/library/#errors). The codes are stable.

## The Sitefile and its values

| Code | Meaning |
| --- | --- |
| `E_SYNTAX` | The Sitefile cannot be parsed |
| `E_UNKNOWN_INSTRUCTION` | No such instruction |
| `E_VALIDATION` | It parses but breaks a rule, such as a missing `EXPORT` |
| `E_UNSUPPORTED` | Not available or not allowed: a JavaScript plugin without `--allow-plugin`, a `TOOL` without `--allow-exec`, `svg` without `--inline-svg` |
| `E_UNDEFINED` | A name or data key that does not exist |
| `E_DUPLICATE` | A name defined twice |
| `E_MISSING_ARG` | An `ARG` with no default and no value |
| `E_TYPE` | A value or file of the wrong kind |
| `E_TEMPLATE` | A template expression or file helper is wrong |
| `E_DATA` | A YAML, CSV, JSON, image or bundle file cannot be read |
| `E_FRONTMATTER` | Bad Markdown frontmatter |
| `E_SCHEMA` | A document does not match its `SCHEMA`, or the schema is invalid |
| `E_ENCODING` | A file or name is not valid UTF-8 |

## Files and paths

| Code | Meaning |
| --- | --- |
| `E_NOT_FOUND` | A file, image, server or other named thing does not exist |
| `E_PATH` | A path in the wrong form |
| `E_PATH_ESCAPE` | A path leaves the build context |
| `E_PATH_COLLISION` | Two paths differ only in case or Unicode form |
| `E_PATH_PORTABLE` | A path Windows or GitHub Pages cannot hold, under `--strict-paths` |
| `E_UNSUPPORTED_FILE` | Not a regular file or folder, or cannot be read as one |
| `E_HARDLINK` | A hard-linked file in the context (see `--allow-hardlinks`) |
| `E_CONFLICT` | Two writes to one path with different content without `--overwrite`, a file where a folder is needed, or `bake` targets with the same output |
| `E_BROKEN_LINK` | `CHECKLINKS` found links to missing files or URLs |

## Network, pins and secrets

| Code | Meaning |
| --- | --- |
| `E_PROTOCOL` | A URL of a kind that is not allowed there |
| `E_SSRF_BLOCKED` | A non-public address (see `--allow-private-network`) |
| `E_HOST_BLOCKED` | A host refused by the allow or deny list |
| `E_FETCH` | A request failed |
| `E_FETCH_STATUS` | The server answered with an error status |
| `E_FETCH_TIMEOUT` | A connection or response timed out |
| `E_REDIRECT` | A redirect that is invalid, too long or not allowed |
| `E_TOO_LARGE` | A size limit was passed |
| `E_INTEGRITY` | Content does not match its digest |
| `E_LOCK_MISMATCH` | Content differs from `Sitefile.lock` (see `--update-lock`) |
| `E_LOCK_MISSING` | Not in the lockfile, under `--frozen-lockfile` |
| `E_UNPINNED` | A remote input with no pin, under `--strict-pins` |
| `E_GIT` | A bad or unsupported Git response |
| `E_SECRET` | A secret is missing or unusable |

## Archives, plugins, output and services

| Code | Meaning |
| --- | --- |
| `E_ARCHIVE` | An archive is corrupt or cannot be read |
| `E_ARCHIVE_UNSAFE` | An archive entry is unsafe (absolute path, `..`, link, device) |
| `E_ARCHIVE_LIMIT` | An archive is over the entry, size or ratio limit |
| `E_PLUGIN` | A plugin or tool failed or returned a bad result |
| `E_EXPORT` | The tree cannot be written in the requested format or for the host |
| `E_EXPORT_UNSAFE` | The destination would replace something (see `--force`) |
| `E_STORE` | A problem in the local image store, or with an image |
| `E_REGISTRY` | A registry request or response failed |
| `E_AUTH` | Registry authentication failed |
| `E_ATTACHMENT` | A `serve` [attachment](/sitefile/serve/#attachments) was refused or failed |
| `E_SERVER` | A detached server operation failed |
| `E_BAKE` | One or more `bake` targets failed |
| `E_USAGE` | The command line or an option is wrong |
| `E_CANCELLED` | The build was cancelled by a program embedding the Rust library |
