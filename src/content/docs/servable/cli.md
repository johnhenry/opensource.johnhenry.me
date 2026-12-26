---
title: "Command line"
description: "servable serve and servable routes, their events and exit codes, listing routes in code, and embedding the CLI in another package."
sidebar:
  order: 2
---

`servable serve <module>` runs an app without a hand-written server script. It's the interface a supervisor (a process
manager, a test harness) drives servable through. Node only.

The module default-exports the compiled app and doesn't call `serve()` itself:

```tsx
/** @jsxImportSource @johnhenry/servable */
import { Router, Route, compile } from "@johnhenry/servable";

export default await compile(<Router><Route path="/hello">Hello</Route></Router>);
```

```sh
npx @johnhenry/servable serve dist/app.js --port 0 --json --watch
```

Point it at JavaScript. Node strips types from `.ts` files but doesn't transform JSX, so compile `.tsx` first (for
example with `tsc`, or `tsc --watch` next to `--watch`).

| Option | Meaning |
| --- | --- |
| `--port <n>` | Port to listen on. `0` picks a free one; the `ready` event reports it. Default `$PORT`, else 3000. |
| `--host <host>` | Interface to bind. Default `127.0.0.1`. |
| `--json` | NDJSON events on stdout. Without it, output is for people. |
| `--watch` | Re-import the module when a file changes. |
| `--watch-path <dir>` | What to watch; repeatable. Default: the module's directory. |
| `--public-url <origin>` | The origin clients use; becomes `request.url`'s origin and `Host`. |
| `--trust-proxy` | Take that origin from `Forwarded`, else `X-Forwarded-Host`/`-Proto`/`-Port`. |
| `--drain-timeout <ms>` | How long shutdown waits for in-flight requests. Default 10000. |

`servable --version` prints the version.

## Events

With `--json`, stdout carries one JSON object per line, and the app's `console.log`/`info`/`debug` go to stderr. Every
event has the envelope `{"v":1,"event":…,"time":…}`. `v` changes only for an incompatible change, so ignore what you
don't recognize.

| Event | Fields | When |
| --- | --- | --- |
| `routes` | `hosts`, `backends`, `notFound`, `complete` | After each good load, before its `ready`. |
| `ready` | `url`, `host`, `port`, `publicUrl`, `module`, `pid`, `ok`, `reload` | Listening, and after every reload. `ok: false` means the module is broken and every request gets a 500 (only under `--watch`). |
| `request` | `method`, `host`, `path`, `status`, `ms` | Each response. |
| `reloading` | `files` | `--watch` saw a change. One `ready` follows. |
| `warning` | `message`, sometimes `code` | Compile warnings, drain timeouts, watcher errors. |
| `error` | `code`, `message`, `fatal`, and sometimes `stack`, `permission`, `errno` | |
| `stopping` | `signal` | SIGTERM or SIGINT received. |
| `stopped` | `exitCode`, `drained` | Last line. |

## Exit codes

| Exit | Error codes | Meaning |
| --- | --- | --- |
| 0 | | Stopped by SIGTERM/SIGINT. |
| 1 | `E_INTERNAL` | Unexpected error, or an uncaught exception after start. |
| 2 | `E_USAGE` | Bad command line. |
| 3 | `E_MODULE_NOT_FOUND`, `E_MODULE_LOAD`, `E_NOT_AN_APP` | The module is missing, threw while loading, or its default export isn't a compiled app. Under `--watch` these aren't fatal. |
| 4 | `E_LISTEN` | Couldn't listen (`errno` says why). |
| 5 | `E_ACCESS_DENIED` | Node's permission model refused something. |

`E_REQUEST` (a handler threw and no `<ErrorBoundary>` caught it; the client gets a 500) is never fatal.

## Lifecycle

- SIGTERM or SIGINT stops accepting connections, waits for in-flight requests up to `--drain-timeout`, then exits 0. A
  second signal exits at once. Windows has no catchable SIGTERM.
- `--watch` re-imports the module in the same process, so the port never changes. Files under the watched directories
  are re-evaluated; packages in `node_modules` aren't. It's not a restart: timers and sockets the old version opened
  keep running.

Behind a proxy that keeps the `Host` header, nothing is needed. Use `--public-url` or `--trust-proxy` for one that
rewrites it, and `--trust-proxy` only when the server is reachable through the proxy alone.

## Node's permission model

It needs `--allow-fs-read` for the module, its imports and `node_modules`, and `--allow-net` to listen.

```sh
node --permission --allow-fs-read="$PWD" --allow-net \
  node_modules/@johnhenry/servable/dist/src/cli.js serve dist/app.js --port 0 --json
```

Run the project's own servable, not a global install: the CLI and the app must share one copy for trailers to reach the
wire.

## Listing routes

`servable routes <module> [--json]` loads the module and prints what it answers, without listening:

```text
(any host)
  GET      /hello
```

`--json` prints the `routes` event. It has one entry per `<Host>` (and `*` for routes outside any), each with its routes
in match order: `path`, `methods`, `kind` (`handler`, `static`, `src`, `redirect` or `mount`), `params`, `hasParams`,
`prefix`, and for redirects `redirect` and `status`. It lists routes, not every URL: middleware that rejects a request
isn't visible.

In code, a compiled app has `describeRoutes()`, which reads the table `compile()` built. `describeRoutes(tree)` does the
same for an uncompiled tree, and `describeLayout()` for the result of `layout()`:

```js
import { describeRoutes, Router, Redirect } from "@johnhenry/servable";

const report = await describeRoutes(Router({ children: Redirect({ from: "/old", to: "/" }) }));
console.log(report.hosts[0].routes[0].path); // /old
```

The types are `RoutesReport`, `HostEntry`, `RouteEntry`, `RouteKind` and `BackendEntry`.

## Embedding the CLI

`@johnhenry/servable/cli` lets a package built on servable ship its own command with the same options, events and exit
codes. [`hostable serve`](/hostable/cli/) is built this way.

```js
#!/usr/bin/env node
import { EXIT, serveCommand, serveUsage } from "@johnhenry/servable/cli";

process.exitCode = await serveCommand(process.argv.slice(3), {
  label: "acme",
  usage: serveUsage("acme", "<Acme>...</Acme>"),
  reloadParam: "acme-reload",
  errorCodes: { E_ACME: EXIT.INTERNAL },
  renderers: { acme: (fields, label) => ({ to: "stdout", text: `${label}: ${fields.note}\n` }) },
  afterLoad: (app, reporter) => reporter.event("acme", { note: "loaded" }),
});
process.exit();
```

`serveCommand(argv, hooks)` takes everything after the word `serve` and resolves with the exit code. Every hook is
optional:

| Hook | What it does |
| --- | --- |
| `label` | Prefix of human output and of the 500 page. |
| `usage` | Help text. |
| `load` | Imports the module and checks its default export (default `loadApp`). |
| `afterLoad(app, reporter)` | Runs after each good load. It replaces the default, which emits `routes`; call `emitRoutes(app, reporter)` to keep it. |
| `requestError(error, reporter)` | Turns an error the app threw into a `Response`, or `{ response, fields }` to add fields to the `request` event. |
| `errorCodes` | Extra `E_*` codes and their exit codes. |
| `renderers` | Human rendering for extra events. |
| `reloadParam`, `loadFailedMessage`, `compileHint` | Wording and the query parameter used by `--watch`. |

Also exported: `runServe(options, reporter, hooks)`, `parseServeArgs()`, `createReporter()`, `routesCommand(argv, hooks)`,
`routesFields()`, `formatRoutesHuman()`, `loadApp()`, `EXIT`, `ERROR_CODES`, `exitCodeFor()` and `CliError`.
