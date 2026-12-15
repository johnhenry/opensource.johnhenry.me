---
title: "API"
description: "The exports, grouped: client and sessions, transports, QMux, utilities, the wire protocol, the @johnhenry/wsh/server subpath, and the other entry points."
sidebar:
  order: 7
---

The first five sections are the package root, which is browser-safe:

```js
import { WshClient, generateKeyPair, MSG } from '@johnhenry/wsh';
```

The Node host and the other entry points are listed after them:
[`/server`](#node-server-johnhenrywshserver) and
[the rest](#other-entry-points). The type declarations that ship with each
entry (`src/*.d.ts`) are the complete reference; this page is the map.

## Client and sessions

| Export | What it is |
| --- | --- |
| `WshClient` | Full-lifecycle client: connect, auth, sessions, files, reverse mode, MCP. `WshClient.exec(url, cmd, opts)` is the one-shot static; it writes a one-byte primer only against hosts that do not advertise `stream-announce` (`primer: false` never sends it). |
| `WshSession` | A single PTY or exec channel — `write`, `resize`, `signal`, `close`, `closeStdin()` (EOF without closing), the `onData` byte callback, `onStderr` (against a host with `exec-pipes`), `onClose(closeReason)` (`Error \| null` — distinguishes a clean close from an abnormal one), `sessionId`/`resumeToken` getters (the credentials for coming back later), and `seq`, the cumulative count of output bytes received. |
| Connection | `connect(url, { username, keyPair \| signer \| password, transport, webTransport, timeout, requireChannelBinding, sealSession, gatewayHalfCloseIdleMs, gatewayLosslessClose, ...hostKeyOptions })`; `disconnect()` / `close()`; `onClose({ source, code, reason, wasClean })`, `closeInfo`, `shutdownReason`; `authTtl`, `channelBinding`, `sessionSealed`, `serverFeatures`, `hasFeature(name)`. A refused login is a `WshAuthError`, a failed connection a `WshConnectionError` (codes in `WSH_ERROR_CODES`). |
| RPC | `openRpc(protocol, { timeoutMs })` returns an `RpcChannel`: `request`, `notify`, `onRequest`, `onProgress`, `close`; errors are `RpcError`. `mcpClientTransport(channel)` is an MCP SDK `Transport`. |
| Gateway | `openTcp(host, port)`, `openUdp(host, port)`, `openUnix(path)`, `openEndpoint(name)`, `listenTcp(port, { onConnection })`, `listenUnix(path, ...)`, and in Node `forwardUnix(...)` / `forwardEndpoint(...)`. Failures are `GatewayError`; `GATEWAY_FAIL`, `GATEWAY_FAIL_TABLE`, `gatewayFailName(code)`. See [Gateway](/wsh/gateway/). |
| Targets | `listTargets()`, then `{ target }` on `openSession`, `exec`, `fileOperation` and `openEndpoint`. |
| Session lifecycle | open · attach · resume · detach. `detach(id)` leaves a session running host-side (a graceful disconnect or `close()` by the owner ends it); `resumeSession(id, token, { lastSeq })` requires the resume token (the original opener returning) and replays only output after `lastSeq`; `attachSession(id, opts)` takes an optional token — ownership or a `grantSessionAccess` ACL grant suffices without one. Both return the `Presence` reply with a non-enumerable `session` (the re-attached `WshSession`). |
| Session management | `listRemoteSessions()` (server round trip, distinct from the local `listSessions()`), `grantSessionAccess(id, principal, permissions)`, `revokeSessionAccess(id, principal, reason)`. |
| Files | `fileList(path)`, `fileStat(path)`, `fileRead(path)`, `fileWrite(path, data, offset?)`, `fileRename(from, to)`, `fileMkdir(path)`, `fileRemove(path)` — each resolves with a `FileResult`-shaped object (`success`, `entries`, `error_message`). `fileWrite` and `fileRename` use spec-conformant `FileOp` + `FileChunk` frames and need the host to advertise `file-write` / `file-rename`; the client throws rather than sending to a host that does not. `upload()` / `download()` move whole files and take `{ signal }`. Against a host that advertises the `wsh-fs` RPC protocol the file calls ride it (`preferRpcFiles = false` opts out). |
| Host key | `connect(url, { expectHostKey, knownHosts, trustOnFirstUse, hostLabel, onHostKey })`, then `client.hostKey` (`{ fingerprint, publicKey, openssh, status }`) and `client.onHostKey`. Failures throw `HostKeyError` with a `code` (`HOST_KEY_MISSING`, `_INVALID`, `_MISMATCH`, `_UNKNOWN`, `_REJECTED`) before any credential is sent. `WshClient.exec()` and `connectReverse()` take the same options. |
| Reverse mode | `connectReverse()` (signs your peer record automatically), `listPeers()` (each entry gains a computed `verified: boolean`), `reverseConnect(fingerprint, timeoutMs?, { sealed, requirePeerProof, proof })` (resolves with `ReverseAccept` or `ReverseReject`; also exposed as `reverseConnectTo`), `trustRelayPeer()` / `untrustRelayPeer()` — relay-forwarded traffic is only delivered from peers you've accepted. |
| `initiateE2E(sessionId, algorithm)` | Ephemeral key exchange deriving an AES-256-GCM key — `'X25519'` (default) or hybrid `'X25519+ML-KEM-768'` (native WebCrypto ML-KEM on Node 24.7+, optional `@noble/post-quantum` fallback; check the returned `hybrid` flag). |
| `session.enableE2E(sharedSecret, { role, coalesce })` | Wires the derived key to real traffic encryption: seals `write()` output into `EncryptedFrame` (AES-256-GCM) and transparently opens incoming sealed frames before `onData` — works on both virtual-mode and stream-mode (PTY/exec) sessions. `role` must be the opposite of the peer's; `coalesce` tunes `WriteCoalescer`'s batching profile. |
| `client.addAuthorizedKey()` | Sends an `AuthorizedKeyAdd` protocol message and resolves with `AuthorizedKeyResult`. The Rust `wsh-server` handles it; the Node server does not. |

## Transports

| Export | What it is |
| --- | --- |
| `WshTransport` | Abstract base — implement it for a custom transport. |
| `WebTransportTransport` | Native WebTransport streams. Takes `serverCertificateHashes` (and any other `WebTransport` constructor option) to pin a self-signed certificate. |
| `WebSocketTransport` | WebSocket carrying QMux-multiplexed streams — same API as the above. |

Pick a transport with the `transport` option on `connect` (`'ws'` or `'wt'`);
the session API is identical regardless. To reach a server with a self-signed
certificate over WebTransport, pass
`webTransport: { serverCertificateHashes: [...] }` — `parseCertificateHash()`
decodes a digest given as hex, base64, bytes, or the `openssl x509
-fingerprint` line, and `normalizeWebTransportOptions()` builds the options
dictionary from loose input. Pinning applies to the WebTransport rung only;
a WebSocket fallback is checked against certificate authorities as usual. (`WS_FRAME_TYPE`, the pre-QMux mux's frame bytes, is
still exported but deprecated and unused.)

## QMux

The WebSocket transport's multiplexing layer is QMux
(draft-ietf-quic-qmux-02): QUIC-v1 frames — STREAM, RESET_STREAM,
flow-control, CONNECTION_CLOSE, plus RESET_STREAM_AT — over the reliable,
ordered WebSocket byte stream, with real windowed backpressure. The
primitives are exported so an alternate server can speak the framing without
reimplementing it:

| Export | What it is |
| --- | --- |
| `QMuxConnection` | The stream state machine + flow control — one per connection. |
| `QMUX_DEFAULTS`, `QMUX_ERROR_CODE`, `QMUX_STREAM_INITIATOR` | Transport parameters, error codes, and initiator constants. |
| `firstBidiStreamId` / `nextBidiStreamId` / `isClientInitiated` / `isBidirectional` | Stream-id arithmetic helpers. |

## Utilities

| Export | What it is |
| --- | --- |
| `WshKeyStore` | Ed25519 key management — IndexedDB storage, OPFS encrypted backup (PBKDF2 + AES-256-GCM). |
| `isEd25519Supported()` | Checks Web Crypto Ed25519 availability before generating a key — a clean unsupported-browser check instead of a `generateKeyPair()` throw. |
| `WshKnownHosts` | JS trust-on-first-use host-identity store (the `ssh_known_hosts` model): `verifyHost`, `addHost`, `removeHost`, `list`. Pass it as `knownHosts` to `connect()`. Every JS host with a `hostKey`, and the Rust `wsh-server` with `[server] host_key`, populates `ServerHello.host_fingerprint` with a signed proof. Defaults to `localStorage` — pass `{ storage }` for a file-backed store in Node. |
| `HostKeyError` | Thrown by `connect()` when a host key fails the caller's policy; carries `code`, and `expected` / `actual` fingerprints where relevant. |
| `WshFileTransfer` | Upload/download via `FileChunk` control messages, 64KB chunks — works on stream-backed and virtual channels alike. `list()` returns decoded entries; `client.fileList()` resolves with the raw `FileResult` whose `entries` is a typed `FileEntry[]`, backing the CLI's `sftp`/`ls` commands on both clients. |
| `WshMcpBridge` | Discover and invoke remote MCP tools over the control channel — calls carry a `call_id` for correlating concurrent in-flight calls. |
| `SessionRecorder` / `SessionPlayer` | Record and replay PTY I/O with original timing. The recording is wsh's own JSON schema, not asciicast v2: it also captures `open` / `exit` lifecycle events that asciicast v2 cannot represent. |
| `WshVirtualSessionBackend`, `normalizeSessionData` | Building blocks for hosting sessions. |
| `generateKeyPair(extractable = false)` | Create an Ed25519 pair via Web Crypto; non-extractable unless you pass `true`. `exportPublicKeySSH(publicKey)` gives the `ssh-ed25519` line to authorize. |
| `sign(privateKey, message)` / `verify(publicKey, signature, message)` | Raw Ed25519 sign and verify. The positional order `(publicKey, signature, data)` is WebCrypto's, and is the one canonical form across wsh, raijin and browsermesh. |
| `signChallenge()` / `verifyChallenge(publicKey, signature, sessionId, nonce, { username })` | Build the transcript (which binds username and session id) and sign it for the auth handshake, and verify one on the host side. |
| `buildPeerRecordTranscript` / `signPeerRecord` / `verifyPeerRecord` | The signed-peer-record primitives behind reverse-mode registration — a distinct signing domain from the auth challenge. |
| `fingerprint(publicKeyRaw)` | SHA-256 hex fingerprint of a raw public key. `podId()`, `fingerprintToPodId()` and `podIdToFingerprint()` give the same hash as base64url, which is a [browsermesh](/browsermesh/primitives/) pod id: one Ed25519 key carries both names. |
| `computeChannelBinding`, `CHANNEL_BINDING_KINDS` | The channel-binding values the login signature can cover. |
| `createOperatorProof` / `verifyOperatorProof`, `SealedBridge` | The operator-proof and sealed-bridge primitives behind `reverseConnect(.., { sealed, requirePeerProof })`. |
| `dispatchSerially` / `SerialQueue` | The ordering-safe dispatch primitives both transports use — for anyone reimplementing the wire in another runtime. |

## Wire protocol

The protocol is the part most libraries leave implicit; wsh makes it an
explicit, code-generated contract. These are the primitives, should you need
to speak it directly or debug a frame:

| Export | What it is |
| --- | --- |
| `MSG` | 110 message-type constants (hex opcodes) — handshake, channel, gateway, guest sharing, compression, copilot, policy, … |
| `CHANNEL_KIND` | `pty`, `exec`, `meta`, `file`, `tcp`, `udp`, `job`, `rpc`. |
| `AUTH_METHOD` | `pubkey`, `password`. |
| `cborEncode` / `cborDecode` / `cborDecodePrefix` / `CborError` | The CBOR codec (maps, arrays, strings, ints, bytes, bools, null, floats). The encoder writes canonical CBOR (sorted map keys, shortest floats). The decoder refuses a length past the buffer, trailing bytes, tags, indefinite lengths and duplicate keys (with the legacy exceptions listed in the repo's `COMPATIBILITY.md`, rule 7); `{ strict: true }` also refuses non-canonical order and widths. Objects decoded from the wire arrive with keys in canonical order, not the sender's insertion order. |
| `frameEncode` / `FrameDecoder` | 4-byte big-endian length-prefixed framing (`FrameSizeError` on oversized claims). |
| `RELAY_FORWARDABLE` / `isRelayForwardable` | The generated allowlist of message types a relay may forward — single source of truth, shared with the Rust server. |

### The opcodes you'll actually see

The opcode space is organized by prefix, and every ordinary session is built
from the same first page of it. These are the codes worth recognizing in a
frame dump:

| Range | Concern | Opcodes |
| --- | --- | --- |
| `0x01`–`0x07` | Handshake & auth | `Hello 0x01` → `ServerHello 0x02` → `Challenge 0x03` → `Auth 0x05` → `AuthOk 0x06` / `AuthFail 0x07` (`AuthMethods 0x04`) |
| `0x10`–`0x17` | Channel lifecycle | `Open 0x10` → `OpenOk 0x11` / `OpenFail 0x12`, then `Resize 0x13`, `Signal 0x14`, `Exit 0x15`, `Close 0x16`, `SessionData 0x17` |
| `0x20`–`0x22` | Control | `Error 0x20`, `Ping 0x21`, `Pong 0x22` |
| `0x30`–`0x38` | Session management | `Attach 0x30`, `Resume 0x31`, `Rename 0x32`, `IdleWarning 0x33`, `Shutdown 0x34`, `Snapshot 0x35`, `Presence 0x36`, `ControlChanged 0x37`, `Metrics 0x38` |

Higher prefixes carry the specialized subsystems — MCP bridging, reverse
mode and relay forwarding, gateway/TCP/UDP proxying, guest sharing,
compression, file transfer, targets, policy, E2E key exchange. Not every
message is implemented by every side; the repo's
[`spec/message-matrix.md`](https://github.com/johnhenry/wsh/blob/main/spec/message-matrix.md)
says which are. The full map is `MSG`
at runtime and `spec/wsh-v1.yaml` in the repo.

The constants in `MSG` are generated from `spec/wsh-v1.yaml` in the repo, not
hand-maintained — so the documented opcodes and the shipped ones cannot drift.

## Node server (`@johnhenry/wsh/server`)

A separate, Node-only subpath; the root never imports it. It needs the
optional peer `ws`, and `@fails-components/webtransport` plus
`@fails-components/webtransport-transport-http3-quiche` only when the
`webTransport` option is used. See [Node server](/wsh/server/) for worked
examples.

```js
import {
  createWshServer, createReverseHost, generateSelfSignedCertificate,
  parseAuthorizedKeys, parseAuthorizedKeyEntries,
  hashPassword, verifyPassword, passwordVerifier, mcpServerAdapter,
} from '@johnhenry/wsh/server';
```

| Export | What it is |
| --- | --- |
| `createWshServer(options)` | Returns a server with `listen()`, `accept(socket, { remote, dataStreams, waitForPeer })`, `close()`, `address()`, `webTransport()`, `hostKey()`, `certificateHashes()`, `rotateCertificate()`, `gatewayStats()` and `peerFingerprints()`. Everything that touches the machine is off unless passed, and with no `auth` every connection is refused. |
| `options.auth` | `{ authorizedKeys, authorize, password, rateLimit }`, or just an `authorize` function. `authorizedKeys` lines may carry [options, capabilities and expiry](/wsh/server/#authorized-key-options-capabilities-and-expiry); `authorize` may return `{ capabilities, expires }`. `password` is `(username, password) => boolean`; `rateLimit` is `{ maxFailures, windowMs, lockoutMs, failureDelayMs, key }`. |
| Host-wide options | `tls`, `usernamePattern`, `loginTimeoutMs`, `connectionTtlMs`, `requireChannelBinding`, `sealSession` / `sealTimeoutMs` / `onSealed`, `onRefused`, `onShare`, `onLog`, `extensions`. |
| `options.rpc` | `{ 'wsh-host': true, 'wsh-fs': true \| { root, ... }, mcp: mcpServerAdapter(server), [name]: (channel, ctx) => ... }`, with `rpcMaxMessageBytes` and `rpcMaxInflight`. |
| `options.gateway` | `{ allow, allowPrivate, socks, udp, reverse, unix, endpoints, network, maxConnections, halfCloseIdleMs, ... }`; see [Gateway](/wsh/gateway/). |
| `options.targets`, `requireTarget` | Named places to run things, each with its own `exec`, `pty`, `fs`, `endpoints` and `authorize`. |
| `options.exec` | `true` (run via `/bin/sh`), `{ cwd, env, shell, timeoutMs, clientEnv, run }`, or a custom runner `(command, io) => Promise<exitCode>` for a host with no shell. |
| `options.pty` | `{ spawn, shell, cwd, env, term }` — bring your own `node-pty` `spawn`. |
| `options.fs` | `{ root, readOnly, maxFileBytes }` — list, stat, read, write, rename, mkdir, remove, upload and download, confined to `root` (`..`, absolute paths and escaping symlinks refused). |
| `options.mcp` | `{ tools, client, authorize, maxConcurrent, timeoutMs }` — tools with JSON-Schema-validated arguments; `client` proxies an MCP SDK client's tools. |
| `options.sessions` | `true` or `{ detachTtlMs, maxDetached, ringBytes, sessionSecret }` — sessions outlive their connection; backs attach, resume, detach and `listRemoteSessions()`. |
| `options.hostKey` | `{ file }`, a `CryptoKeyPair`, or `true` — advertise a signed Ed25519 host identity; read it with `server.hostKey()`. |
| `options.webTransport` | `{ port, host, path, cert, privKey, selfSigned, secret }` — also listen over HTTP/3. `server.webTransport()` returns `{ url, certificateHash, certificateHashHex, notAfter, ... }`. |
| `options.relay` | `{ canRegister, canConnect, maxPeers, connectTimeoutMs, maxOperatorsPerPeer, carryGateway, onUnreachable }` — act as a relay; default deny. |
| `createReverseHost(options)` | A host that dials out to a relay: `{ url, username, keyPair, accept, exec, pty, fs, mcp, rpc, gateway, requireOperatorProof, maxOperators, reconnect }`; returns `{ start(), close(), fingerprint, connected }`. `accept` may return `{ capabilities, expires }`. |
| `hashPassword(password)` / `verifyPassword` / `passwordVerifier(stored)` | scrypt PHC strings for `auth.password`. |
| `mcpServerAdapter(serverOrFactory)` | Serve an MCP SDK `Server` on an `rpc` channel. |
| `parseAuthorizedKeyEntries(text)` | `{ entries, refused }`, each key with its permissions. |
| `generateSelfSignedCertificate({ hosts, validityDays })` | Dependency-free ECDSA P-256 certificate for `serverCertificateHashes`: `{ cert, privKey, hash, hashHex, notBefore, notAfter }`. |
| `parseAuthorizedKeys(text)` | `authorized_keys`-style text to raw 32-byte Ed25519 keys, for lines without options only; malformed lines are skipped. |
| `STREAM_ANNOUNCE` | The `'stream-announce'` feature string the host advertises (also `STREAM_ANNOUNCE_FEATURE` and `MCP_CALL_ID_FEATURE` from the root). |

## Other entry points

Each is described where it is used; these are the names to import.

| Entry | Main exports |
| --- | --- |
| [`@johnhenry/wsh/memory`](/wsh/hosts/#in-memory-host) | `createMemoryHost`, `createSocketPair` |
| [`@johnhenry/wsh/host`](/wsh/hosts/#your-own-transport) | `createConnectionFactory`, `bindSocket`, `resolveBackends`, `resolveHostKey`, `buildAuthorizer`, `authMethods`, `hostFeatures`, `REFUSAL_REASONS` |
| [`@johnhenry/wsh/reverse`](/wsh/hosts/#in-memory-host) | `createReverseHost` (browser-safe form) |
| [`@johnhenry/wsh/pipe-relay`](/wsh/hosts/#pipe-relay) | `createPipeRelay`, `newRendezvousId`, `pipeUrl`, `watchPairing`, `PIPE_CLOSE_REASONS` |
| [`@johnhenry/wsh/page`](/wsh/hosts/#a-page-as-a-host) | `createPageHost`, `captureWebMcp`, `webmcpTools`, `serveMcpOverDuplex`, `exposeObjects`, `createDomPrompt`, `createPageIndicator` |
| [`@johnhenry/wsh/duplex`](/wsh/hosts/#over-a-duplex) | `serveWshOverDuplex`, `connectWshOverDuplex`, `createDuplexSocket` |
| [`@johnhenry/wsh/objects`](/wsh/hosts/#remote-objects) | `exposeObjects`, `openObjects`, `get`, `set`, `call`, `construct`, `snapshot`, `describe`, `on`, `off`, `use`, `release`, `createObjectsServer`, `createObjectsClient`, `createDuplexPeer`, `ObjectsError` |
| `@johnhenry/wsh/objects-types` | `describeRootTypes`, `narrowTypes`, `checkTypeText` |
| [`@johnhenry/wsh/mcp-stdio`](/wsh/hosts/#wsh-mcp-a-stdio-bridge) | `runMcpStdioBridge`, `loadIdentity`, `defaultIdentityPath`, `McpBridgeError` |
| [`@johnhenry/wsh/gateway`](/wsh/gateway/#a-network-you-supply) | `createGatewaySession`, `normalizeGateway`, `normalizeNetwork`, `gatewayFeatures`, `GATEWAY_FAIL` |
| [`@johnhenry/wsh/address-guard`](/wsh/gateway/#the-address-guard) | `classifyAddress`, `isPublicAddress`, `checkAddress`, `resolveChecked`, `dialChecked`, `dialUdpChecked`, `ADDRESS_CLASSES`, `AddressGuardError` |
| [`@johnhenry/wsh/wisp`](/wsh/gateway/#a-wisp-relay-on-your-own-computer) | `createWispRelay`, `createRelayGuard`, `createWispServer`, `websocketTransport`, `dataChannelTransport`, `framedStreamTransport`, `loadRelayPolicy`, `refuseAllPolicy` |
| [`@johnhenry/wsh/relay-policy`](/wsh/gateway/#the-relay-policy-format) | `parseRelayPolicy`, `openRelayPolicy`, `loadRelayPolicy`, `originAllowed`, `portAllowed`, `destinationAllowed`, `keyAllowed`, `describeRelayPolicy`, `RELAY_POLICY_VERSION` |
| [`@johnhenry/wsh/capabilities`](/wsh/server/#authorized-key-options-capabilities-and-expiry) | `permits`, `checkCapabilities`, `parseCapabilityList`, `CAPABILITIES_NOTATION_VERSION` |
| [`@johnhenry/wsh/identity`](/wsh/server/#authorized-key-options-capabilities-and-expiry) | `identityOf`, `fingerprint`, `podId`, `fingerprintToPodId`, `podIdToFingerprint`, `rawKeyToOpenSsh`, `openSshToRawKey`, `publicKeyToOpenSsh`, `parseOpenSshKey`, `normalizeIdentity`, `authorizedKeyLine` |

### Testing

`@johnhenry/wsh/testing` exports the QMux record and frame codec
(`encodeRecord`, `RecordDecoder`, `decodeFrames`, `encodeStream` and the other
frame encoders), for a test that reads, alters and re-wraps what travels on a
connection, plus test doubles for code that embeds wsh:
`createInProcessPipeRelay`, `createMemoryPair`, `createFakeNetwork`,
`wispTestClient` and the Wisp relay conformance kit `runRelayGuardConformance`.
The entry is not a stable API.
