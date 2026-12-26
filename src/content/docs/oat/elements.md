---
title: Elements
description: <optical-send> and <optical-receive> in practice — attributes, properties, methods, events, and measured throughput.
planet: oat
sidebar:
  order: 3
---

```sh
npm install @johnhenry/oat-sender @johnhenry/oat-receiver
```

```ts
import { defineOpticalSend } from '@johnhenry/oat-sender';
import { defineOpticalReceive } from '@johnhenry/oat-receiver';

defineOpticalSend();
defineOpticalReceive();
```

## `<optical-send>`

```html
<optical-send id="sender" autostart controls frame-rate="12"></optical-send>
```

```ts
sender.source = file; // builds the artifact; `autostart` then starts transmitting
```

Assigning `source` calls `prepare()`, which reads the value and builds the artifact. It does not start transmitting. Without `autostart`, call `start()` once `oat-manifest-ready` has fired:

```ts
sender.addEventListener('oat-manifest-ready', () => sender.start());
sender.source = file;
```

`source` accepts a `Blob` or `File`, a `Uint8Array` or `ArrayBuffer`, a `ReadableStream` or async iterable, or a string. **A string that looks like a URL is fetched, not sent as text**: one with a scheme followed by `//`, or one starting with `/`, `./` or `../`. To send such a string as text, wrap it: `new Blob([text], { type: 'text/plain' })`.

You can assign a new `source` to a sender that is already transmitting: it goes on with the new artifact. If you set `source` twice, the last one is sent, even when the first takes longer to load.

### Attributes

Set these before assigning `source`, except where noted.

| Attribute | Default | Meaning |
| --- | --- | --- |
| `src` | | A URL or string to use as `source`; also read when changed |
| `autostart` | off | Start transmitting as soon as the artifact is built |
| `controls` | off | Show a pause/resume button and a progress bar |
| `frame-rate` | `12` | Frames per second; read on `start()` |
| `block-size` | `200` | Source block size in bytes |
| `ecc` | `M` | QR error correction, `L`, `M`, `Q` or `H`; read on every frame |
| `compression` | `none` | `none` or `gzip` |
| `type` | from the source | Media type of the payload |
| `title` | `Optical transfer` | Title of a UI proposal |
| `summary` | | Summary of a UI proposal |
| `origin-id` | the page's origin | Sender identity named in a UI proposal |
| `session-id` | | Binds the artifact to a session. A receiver with a `session-id` accepts only artifacts with the same one |
| `ttl-ms` | one hour | Lifetime of the artifact, in milliseconds |
| `ui-mode` | `safe-html` | Profile a UI proposal asks for. `sandboxed-html` also sends the proposal as a `sandboxed-html` view |
| `ui-sanitize` | `forms` | Sanitization profile named in the proposal |
| `verify="signature"` | off | Fail unless `signingKey` is set |
| `loop-limit` | `0` (endless) | Stop after this many sweeps of about 1.3 frames per source block |

### Properties and methods

| Member | What it does |
| --- | --- |
| `source` | The payload (above) |
| `signingKey` | `{ secretKey, keyId? }`; unsigned if unset |
| `metadata` | An object copied into the artifact |
| `artifact`, `state`, `framesSent`, `frameRate`, `blockSize` | Read-only |
| `prepare()` | Rebuild the artifact from `source` |
| `sendArtifact(artifact)` | Transmit an artifact you built yourself |
| `start()`, `pause()`, `toggle()` | Start or resume, and pause |
| `stop()` | The same as `pause()`: the state becomes `paused`, and `start()` carries on |

A sender that you move elsewhere in the page while it transmits carries on there.

### Events

| Event | Fires when | `e.detail` |
| --- | --- | --- |
| `oat-state-change` | `state` changes: `preparing`, `manifest-ready`, `transmitting`, `paused`, `complete`, `error` | `{ state }`, plus `blockCount`, `byteLength` or `error` |
| `oat-manifest-ready` | The artifact is built and ready to transmit | `{ artifact }` |
| `oat-progress` | A frame was sent | `{ framesSent }` |
| `oat-complete` | `loop-limit` was reached | `{ framesSent }` |
| `oat-error` | Anything failed, including a payload that is [too large for a receiver](/oat/#size-and-speed-limits) | `{ error }` |

### Expiry and long-running senders

An artifact expires one hour after it is built. The `ttl-ms` attribute changes that. For a sender that stays on screen, rebuild the artifact from time to time:

```ts
setInterval(() => sender.prepare(), 30 * 60_000); // new expiry and nonce
```

A sender that is transmitting goes on with the new artifact.

## `<optical-receive>`

```html
<optical-receive id="receiver" controls ui-policy="safe"></optical-receive>
```

```ts
await receiver.start(); // asks for the camera (HTTPS or localhost)
receiver.stop();        // releases it
receiver.reset();       // forget the current transfer
```

The receiver takes one artifact at a time. After a transfer completes it ignores further frames until you call `reset()`. `stop()` while it is scanning, or while it waits for the camera permission, returns to the state `idle`, and `start()` works again. After a finished transfer, call `reset()` first, then `start()`. When a result is `rejected` and the camera is still running, use `reset()`, not `start()`.

### Attributes

| Attribute | Default | Meaning |
| --- | --- | --- |
| `controls` | off | Show a progress bar |
| `ui-policy` | `safe` | `none` downgrades every UI proposal |
| `require-signature` or `verify="signature"` | off | Refuse unsigned artifacts |
| `accept` | any | Comma-separated media types to accept |
| `session-id` | | Accept only artifacts bound to this session (also the `sessionId` property) |
| `camera` | `environment` | `facingMode` passed to the camera; read on `start()` |
| `scan-rate` | `8` | Frames scanned per second; read on `start()` |
| `max-scan-width` | `1280` | Camera frames are scaled down to this width before decoding; `0` keeps the full size |

### Properties and methods

| Member | What it does |
| --- | --- |
| `capabilityPolicy` | What may be granted; from `createCapabilityPolicy(allowed, denied)`. Default: nothing |
| `trustedPublicKeys` | Hex public keys of trusted senders |
| `requireExplicitTrust` | Ask about any key not on that list |
| `replayGuard` | Replay memory; `null` turns it off ([Security model](/oat/security/#expiry-replay-and-session-binding)) |
| `allowUnsafeHtml` | Opt in to the M6 sandbox; needs a non-empty trust list |
| `requireSignatureFor` | Profiles (`safe-view`, `safe-html`, `sandboxed-html`) that need a signature |
| `approvalPolicy` | Per profile: `automatic`, `prompt` or `prompt-with-warning` |
| `autoApprove` | Capabilities granted without asking |
| `decodeWorker` | A `Worker` for QR decoding off the main thread (below) |
| `state`, `artifact`, `verification`, `uiDecision`, `progress`, `framesSeen` | Read-only |
| `start()`, `stop()`, `reset()` | Camera and session, as above |
| `processFrame(imageData)`, `processFrameAsync(imageData)` | Feed a frame from somewhere other than the camera |
| `trustSenderAndContinue()`, `rejectUnknownSender()` | Answer `oat-unknown-sender` |
| `confirmProposal()`, `dismissProposal()` | Answer `oat-consent-required` |
| `approveCapabilities(list)`, `checkCapability(name)` | Grant and check capabilities |
| `buildDecisionArtifact(sign?)` | A `ui.decision` to send back ([UI proposals](/oat/ui/#send-a-decision-back)) |

To decode in a worker, using your bundler's worker syntax:

```ts
receiver.decodeWorker = new Worker(
  new URL('@johnhenry/oat-receiver/decode-worker-entry', import.meta.url),
  { type: 'module' },
);
```

### Events

| Event | Fires when | `e.detail` |
| --- | --- | --- |
| `oat-state-change` | The receiver's state machine moves | `{ state }` |
| `oat-frame` | A frame was processed | `{ decoded, progress, framesSeen }` |
| `oat-artifact` | A verified artifact was reconstructed | `{ artifact, verification }` |
| `oat-ui-proposal` | The sender proposed a UI and there is a decision to act on | `{ proposal, decision, artifact }` |
| `oat-consent-required` | `approvalPolicy` asks for confirmation first | `{ proposal, decision, artifact }` |
| `oat-unknown-sender` | With `requireExplicitTrust = true`, a validly signed artifact arrived from a key not yet trusted | `{ artifact, verification, publicKeyHex }` |
| `oat-rejected` | The artifact failed verification or was declined | `{ verification }` or `{ reasons }` |
| `oat-error` | Anything failed | `{ error }` |

`oat-artifact` gives you the envelope, not the bytes:

```ts
import { extractPayload } from '@johnhenry/oat-protocol';

receiver.addEventListener('oat-artifact', async (e) => {
  const { artifact } = e.detail;
  const bytes = await extractPayload(artifact); // decompresses if needed
  const file = new Blob([bytes], { type: artifact.mediaType });
});
```

## Slots and parts

`<optical-receive>` shows one slot at a time: `empty`, `scanning`, `verifying`, `complete`, `rejected` or `error`. Put your own content in them to replace the built-in text. `<optical-send>` has the slots `empty` and `manifest`.

Both can be styled with `::part()`. Sender: `shell`, `frame`, `qr-canvas`, `controls`, `progress`. Receiver: `shell`, `camera-preview`, `controls`, `progress`, `trust-warning`.

## Which settings take effect when

Receiver policy properties (`capabilityPolicy`, `trustedPublicKeys`, `allowUnsafeHtml`, `approvalPolicy`, …) rebuild the policy engine when you write them, as does changing the `ui-policy` attribute. `accept`, `require-signature`, `verify` and `session-id` are read when an artifact is verified. None of these re-decides a transfer that has already finished: call `reset()` and scan again, keeping in mind that the replay guard rejects an artifact it has already accepted.

## Measured throughput

At 200-byte blocks and 12 frames per second, the simulator with no frame loss delivers about **133 KB per minute**, and needs about 8% more frames than there are source blocks. A real screen and camera can only be slower. The reference demo caps file transfers at 300 KB, a little over two minutes at that rate, although the library does not require a cap that low. See [size and speed limits](/oat/#size-and-speed-limits).
