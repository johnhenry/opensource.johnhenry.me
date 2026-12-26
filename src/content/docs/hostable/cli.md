---
title: "Command line"
description: "hostable serve runs a gateway module, hostable routes lists what it answers. Events, exit codes, backends and Node permissions."
sidebar:
  order: 2
---

`hostable serve <module>` runs a gateway and `hostable routes <module>` lists what it answers. Together they are what a
supervisor drives hostable through. Node only.

The module default-exports the compiled gateway and doesn't call `serve()` itself:

```tsx
/** @jsxImportSource @johnhenry/hostable */
import { Gateway, Host, Route, Upstream, compile } from "@johnhenry/hostable";

export default await compile(
  <Gateway>
    <Host name="www.localhost">
      <Route path="/">Hello</Route>
    </Host>
    <Host name="api.localhost">
      <Upstream path="/v1/*" url="http://127.0.0.1:3021" />
    </Host>
  </Gateway>,
);
```

Point the CLI at JavaScript, so compile a `.tsx` file first:

```sh
npx @johnhenry/hostable routes dist/gateway.js
npx @johnhenry/hostable serve dist/gateway.js --port 0 --json --watch
```

```text
www.localhost
  GET      /
api.localhost
  GET,POST,PUT,PATCH,DELETE,HEAD,OPTIONS /v1/*
backends:
  api.localhost/v1/* -> http://127.0.0.1:3021
```

## Options

`hostable serve` is [`servable serve`](/servable/cli/)'s runtime with hostable's additions, so the options, the NDJSON
envelope, the lifecycle and the exit codes are the same.

| Option | Meaning |
| --- | --- |
| `--port <n>` | Port. `0` picks a free one. Default `$PORT`, else 3000. |
| `--host <host>` | Interface. Default `127.0.0.1`. |
| `--json` | NDJSON events on stdout. |
| `--watch` | Re-import the module when a file changes. |
| `--watch-path <dir>` | What to watch (repeatable). Default: the module's directory. |
| `--public-url <origin>` | The origin clients use. |
| `--trust-proxy` | Take the origin from `Forwarded` / `X-Forwarded-*`. |
| `--drain-timeout <ms>` | How long shutdown waits. Default 10000. |

`hostable routes <module> [--json]` prints the list without listening. `hostable --version` prints the version.

## The `routes` event

`serve --json` emits it after every successful load, before `ready`; `routes --json` prints only it:

```json
{"v":1,"event":"routes","time":"…",
 "hosts":[
   {"hostname":"www.localhost","pattern":false,"routes":[
     {"path":"/","methods":["GET"],"kind":"static","params":[],"hasParams":false,"prefix":""}],
    "notFoundPrefixes":[]},
   {"hostname":"api.localhost","pattern":false,"routes":[
     {"path":"/v1/*","methods":["GET","POST","PUT","PATCH","DELETE","HEAD","OPTIONS"],"kind":"handler","params":[],"hasParams":true,"prefix":""}],
    "notFoundPrefixes":[]}],
 "backends":[{"hostname":"api.localhost","path":"/v1/*","url":"http://127.0.0.1:3021","methods":["GET","POST","PUT","PATCH","DELETE","HEAD","OPTIONS"]}],
 "notFound":false,"complete":true}
```

The fields are those of [servable's route listing](/servable/cli/#listing-routes), with `backends` filled in.
`complete: false` means the default export can't describe itself (it wasn't made by hostable's or servable's
`compile()`).

## Backends

hostable doesn't start, stop or health-check the processes behind `<Upstream url=…>`. A supervisor reads `backends`
from the `routes` event and runs them. The order doesn't matter: a request to a backend that isn't up gets a 502, and a
backend can be restarted on its own. `app=` and `handler=` upstreams run in the gateway's process and aren't listed.

## `E_UPSTREAM`

A failed `url=` fetch is a non-fatal `error` event, followed by the request's own `request` event with the same status:

```json
{"v":1,"event":"error","time":"…","code":"E_UPSTREAM","message":"upstream unreachable: ECONNREFUSED","fatal":false,
 "errno":"ECONNREFUSED","address":"127.0.0.1","port":3021,"status":502,
 "backend":{"hostname":"api.localhost","path":"/v1/*","url":"http://127.0.0.1:3021","methods":["GET","POST","PUT","PATCH","DELETE","HEAD","OPTIONS"]},
 "method":"GET","path":"/v1/users"}
```

| Field | Meaning |
| --- | --- |
| `status` | What the client got: 502 (unreachable) or 504 (`timeout=` ran out). |
| `errno`, `address`, `port` | From Node's `fetch()` error, when it has them. |
| `backend` | The matching entry of the `routes` event's `backends`. Also on the `request` event. |
| `method`, `path` | The gateway request's method, path and query. |

A `handler=` or `app=` upstream whose own `fetch()` fails also reports `E_UPSTREAM`, without `backend`.

## Exit codes

| Exit | Error codes | Meaning |
| --- | --- | --- |
| 0 | | Stopped by SIGTERM/SIGINT, or `routes` succeeded. |
| 1 | `E_INTERNAL` | Unexpected error, or an uncaught exception after start. |
| 2 | `E_USAGE` | Bad command line. |
| 3 | `E_MODULE_NOT_FOUND`, `E_MODULE_LOAD`, `E_NOT_AN_APP` | The module is missing, threw while loading, or its default export isn't a compiled app. Under `--watch` these aren't fatal. |
| 4 | `E_LISTEN` | Couldn't listen. |
| 5 | `E_ACCESS_DENIED` | Node's permission model refused something. |

`E_REQUEST` (a handler threw) and `E_UPSTREAM` are never fatal.

## Node's permission model

It needs `--allow-fs-read` for the project (module, imports and `node_modules`), and `--allow-net` to listen; the same
flag covers forwarding to backends. `hostable routes` needs only the read access.

```sh
node --permission --allow-fs-read="$PWD" --allow-net \
  node_modules/@johnhenry/hostable/dist/src/cli.js serve dist/gateway.js --port 0 --json
```
