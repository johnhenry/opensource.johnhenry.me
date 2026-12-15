---
title: Objects, realms & priority-mux
description: Three smaller browsermesh packages - browsermesh-objects (wsh remote objects over a protocol channel), browsermesh-realm (signed membership domains, a preview) and browsermesh-priority-mux (priority scheduling for one ordered connection).
sidebar:
  order: 10
---

Three packages that each do one thing. All need Node 26 or later to install, import no Node built-ins, and run in a browser and in Node.

## Objects

`@johnhenry/browsermesh-objects` (0.1.5) carries [wsh](/wsh/)'s remote-object layer over a [protocol channel](/browsermesh/apps/#channels-what-other-protocols-ride-on). A pod exposes named roots; another pod reaches them by path (`await remote.app.counter.value`), with values, events, handles and one-way callbacks.

```sh
npm install @johnhenry/browsermesh-objects @johnhenry/browsermesh-apps @johnhenry/wsh
```

`apps` (`>=0.21.0`) and `@johnhenry/wsh` (`>=0.49.0`) are required peers.

```js
import { attachService, createMeshProtocolService, protocolScope } from '@johnhenry/browsermesh-apps'
import { exposeObjectsOnMesh, openObjectsOnMesh } from '@johnhenry/browsermesh-objects'
import { on } from '@johnhenry/wsh/objects'

// host
const host = attachService(node, undefined, createMeshProtocolService())
const objects = exposeObjectsOnMesh(host, {
  roots: { app },
  allow: { get: ['app.title', 'app.counter.**'], call: ['app.counter.inc'], on: ['app.bus@ready'] },
  watch: node.registry.onAccessChange.bind(node.registry), // end a session when a grant is revoked or expires
})
node.registry.grantCapabilities(peerPodId, [protocolScope('objects'), 'objects:app:get', 'objects:app:call'])

// consumer
const { roots, close } = await openObjectsOnMesh(service, hostPodId)
await roots.app.title
await roots.app.counter.inc(1)
await on(roots.app.bus, 'ready', (data) => {})   // refused: the grant has no objects:app:on
```

Two authorisations apply to every operation, and both must allow it:

- **wsh's allow-lists** (`allow`): what the host offers at all, by path.
- **The registry's grants** for the channel's verified peer: `protocol:objects:open` to open, then `objects:ROOT:get`, `objects:ROOT:call`, `objects:ROOT:set` and `objects:ROOT:on`, per root and per action.

Things to know:

- `on` is not `get`. A peer granted only `objects:app:get` is refused a subscription.
- A request is judged when it arrives, so a revoked grant refuses the next one. An open subscription or callback is judged again at every delivery; pass `watch` to close the session as soon as the registry announces the change.
- **It is not a sandbox.** A `call` runs the host application's function with the caller's arguments and the application's authority. List only the functions you would hand to that peer.
- The helpers that work on references (`get`, `set`, `call`, `on`, `off`, `snapshot`, `describe`) are wsh's, from `@johnhenry/wsh/objects`.

`exposeObjectsOnMesh()` returns `{ protocol, authorizer, stop(), sessions(), stats() }`; `openObjectsOnMesh()` returns `{ roots, channel, peer, close() }` and rejects with `ObjectsOnMeshError` (`reason: 'not-served'`) for a peer that does not serve the protocol.

Full reference: [packages/browsermesh-objects](https://github.com/johnhenry/browsermesh/tree/main/packages/browsermesh-objects).

## Realm

`@johnhenry/browsermesh-realm` (0.1.0) is the pure logic of **realms**. A realm is a membership domain: a signed descriptor names the roles, and an issuer-signed credential says a key holds one.

**It is a preview.** The API may change before 1.0. Tickets, admitters, federation and live peer listing are not built.

```sh
npm install @johnhenry/browsermesh-realm @johnhenry/browsermesh-primitives
```

`primitives` (`>=0.8.0`) is the only peer. The package has no I/O, no network and no clock of its own: every function takes plain objects and a `now`.

```js
import { createDescriptor, signDescriptor, verifyDescriptor,
         issueCredential, verifyCredential, checkSubject } from '@johnhenry/browsermesh-realm'

const d = await createDescriptor({ name: 'my realm', root: { key: rootKey }, issuers: [{ key: issuerKey, notAfter }],
                                   roles: { guest: ['protocol:mcp:open'], member: ['mcp:search:call'] } })
const { text } = await signDescriptor(d, rootIdentity)
const v = await verifyDescriptor(text, { pinnedId: d.id, now })   // { ok, descriptor, chainLength } | { ok: false, reason }

const { text: cred } = await issueCredential({ realm: d.id, subject: memberKey, role: 'member', serial: 1,
                                               notBefore, notAfter, epoch: 0 }, issuerIdentity)
const c = await verifyCredential(cred, v.descriptor, { now })
checkSubject(c, keyTheLinkProved)
```

Things to know:

- **Verifiers do not throw on hostile input.** They return `{ ok: false, reason, detail }`. Builders throw a `RealmError` with a stable `code`.
- **Times are whole seconds.** The registry takes milliseconds; the caller multiplies.
- **A role's scope is written out in full**, `ns:resource:action`. A `*`, an empty segment, or fewer than three segments is rejected even when correctly signed.
- **The realm id is the hash of the first root key**, so rotating the root does not change it. Pin the id; a descriptor is checked against it.
- **A credential is always for a key.** There is no keyless credential, so no invitation tickets.
- **A realm grants nothing on a host by itself.** The host's `realmPolicy` says which realms it honours and the most a role may be granted there. See [the registry](/browsermesh/apps/#access-control-the-registry).

Where it is used: [`createMeshNode({ realm })`](/browsermesh/apps/#createmeshnode) wires the exchange into a node, and [`meshctl realm`](/browsermesh/meshctl/#realms) creates realms and signs credentials from the command line.

Full reference: [packages/browsermesh-realm](https://github.com/johnhenry/browsermesh/tree/main/packages/browsermesh-realm). Design: [`docs/design/realms.md`](https://github.com/johnhenry/browsermesh/blob/main/docs/design/realms.md).

## Priority-mux

`@johnhenry/browsermesh-priority-mux` (0.0.1) keeps a large send from delaying a small urgent one on a connection that has only one ordered stream, such as a WebSocket. It chunks messages and interleaves the chunks by priority. No dependencies.

```sh
npm install @johnhenry/browsermesh-priority-mux
```

```js
import { PriorityMux } from '@johnhenry/browsermesh-priority-mux'

// adapter: anything shaped { send(bytes), on(event, cb), close?() }
const mux = new PriorityMux(adapter, { chunkSize: 16 * 1024 })

mux.on('message', (data, meta) => console.log(meta.priority, data))

mux.send(bigSyncDelta, { priority: 'low' })
mux.send({ type: 'ping' }, { priority: 'high' })   // arrives first, though queued second
```

- Options: `chunkSize` (16384), `tiers` (`['high', 'normal', 'low']`), `starvationGuardInterval` (8), `priorityOf(data)`, `defaultPriority` (`'normal'`), `scheduleFn`.
- `send()` returns `{ msgId, total, priority }`. Bytes, strings and JSON values come out the other end as what was sent, and a message is never delivered in part.
- Every eighth drain slot goes to the lowest non-empty tier, so a flood of high-priority sends cannot starve it.
- **Both ends must run the mux.** What goes on the wire is its own binary frames, not your messages.
- It borrows the idea of favouring short messages from Homa. It does not implement Homa's wire protocol or congestion control.

`browsermesh-transport`'s adapters have the shape the mux expects. A WebRTC link does not need it: that transport already has a separate [bulk lane](/browsermesh/apps/#sending-to-peers-wire-format-the-bulk-lane-and-broadcast).

Full reference: [packages/browsermesh-priority-mux](https://github.com/johnhenry/browsermesh/tree/main/packages/browsermesh-priority-mux).
