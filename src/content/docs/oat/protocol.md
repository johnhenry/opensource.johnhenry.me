---
title: Protocol & codecs
description: The artifact envelope, canonical CBOR, Ed25519 signatures, capabilities — and the fountain-coded QR wire format underneath.
sidebar:
  order: 2
---

`@johnhenry/oat-protocol` and `@johnhenry/oat-qr-fountain` are the two layers neither custom element exposes directly, but both build on.

## The artifact envelope

Every payload — a message, a file, a UI proposal, a signed decision, a bootstrap manifest — travels as an **artifact**: canonical CBOR, a content digest, and an optional Ed25519 signature.

```ts
import { buildArtifact, generateSigningKey, verifyArtifact, extractPayload } from '@johnhenry/oat-protocol';

const { secretKey } = generateSigningKey();
const artifact = await buildArtifact({
  mediaType: 'text/plain',
  payload: new TextEncoder().encode('signed state'),
  sign: { secretKey },
});

// on the other end:
const result = verifyArtifact(artifact, { requireSignature: true });
if (result.valid) {
  const bytes = await extractPayload(artifact); // decompresses if needed
}
```

`verifyArtifact()` returns an object, `{ valid, digestValid, signatureValid, expired, reasons }`, and never throws. Test `result.valid`: the object itself is truthy even for a tampered artifact. Without `requireSignature: true`, an unsigned artifact with a good digest is valid, and `signatureValid` is `'absent'`.

The envelope's shape (`OatArtifact`) is small enough to hold in your head:

| Field | Shape | Notes |
| --- | --- | --- |
| `version` | `1` | |
| `id` | string | |
| `createdAt` / `expiresAt?` | strings (ISO timestamps) | `buildArtifact` sets `expiresAt` to one hour after `createdAt`; change it with `ttlMs` or `expiresAt` |
| `nonce?` | string | random per artifact; lets a receiver reject a repeat |
| `sessionId?` | string | binds the artifact to one transfer; set with `sessionId` |
| `mediaType` | string | a `Blob`/`File` source carries its own `type` here |
| `payload` | `Uint8Array` | optionally gzipped when `compression: 'gzip'` |
| `digest` | `{ algorithm: 'sha256', value }` | always present; computed with `digest`/`signature` excluded |
| `signature?` | `{ algorithm: 'ed25519', publicKey, value, keyId? }` | covers everything but itself — payload *and* digest bound together |
| `encryption?` | `{ scheme, keyEnvelope, recipientHint? }` | |
| `uiProposal?` | `UiProposalEnvelope` | the negotiated-UI path |
| `metadata?` | `Record<string, unknown>` | |

**The signature carries the signer's public key inline.** There's no separate key-exchange step for cross-device use — a valid signature alone tells you *some* key signed it. Whether that key is one you should trust is a separate question, handled by trust-on-first-use (see [Security model](/oat/security/)).

## Capabilities

A sender can request capabilities (e.g. `calendar.event.create`); the effective grant is always the intersection of three sets:

```
effective = sender requested ∩ receiver policy ∩ user-approved grants
```

Rendering a UI is never itself authority. Declarative actions carry typed, receiver-mediated requests — never remote code, never a DOM handle back to the sender.

## `ui.decision` — signed acknowledgments travel back too

The receiver can build a signed acknowledgment of what happened (accepted/downgraded/rejected, which capabilities were actually granted/denied, a correlation token) and send it back over any channel — including a second `<optical-send>`/`<optical-receive>` pair, so a full round trip can happen entirely optically with no other transport.

`extractUiDecision()` refuses to extract anything without a verified signature, since a decision artifact is itself a claim that capabilities were granted — an unsigned one is worthless as an audit record.

## The wire format: `@johnhenry/oat-qr-fountain`

LT (Luby Transform) fountain coding turns an artifact into a stream of QR frames that survives loss, duplication, and reordering — the receiver doesn't need every frame, or frames in order, just *enough* of them.

```sh
npm install @johnhenry/oat-qr-fountain
```

```ts
import {
  prepareSource,
  generatePackets,
  FountainDecoder,
  encodePacket,
  decodePacket,
} from '@johnhenry/oat-qr-fountain/fountain';

const bytes = new TextEncoder().encode('a payload longer than one block '.repeat(20));
const artifactId = crypto.getRandomValues(new Uint8Array(16));
const source = prepareSource(bytes, 200, artifactId); // 200-byte blocks

const decoder = new FountainDecoder(source.sourceBlockCount, source.blockSize, source.totalLength);
for (const packet of generatePackets(source)) { // endless
  const frame = encodePacket(packet); // the bytes one QR code carries
  if (Math.random() < 0.3) continue; // a lost frame
  if (decoder.addPacket(decodePacket(frame))) break; // true once complete
}
console.log(new TextDecoder().decode(decoder.reconstruct()));
```

To show progress, read `decoder.progress` (the solved fraction) or `decoder.solvedBlocks` (one boolean per source block).

| Import | Contents |
| --- | --- |
| `@johnhenry/oat-qr-fountain/fountain` | `prepareSource`, `generatePackets`, `counterSeeds`, `FountainDecoder`, `encodePacket`, `decodePacket`, `PacketCycle`, the LT helpers and the size limits |
| `@johnhenry/oat-qr-fountain/encode` | `renderPacketToCanvas`, `renderPacketToDataUrl` |
| `@johnhenry/oat-qr-fountain/decode` | `decodePacketFromImageData` |
| `@johnhenry/oat-qr-fountain` | all of the above |

The `fountain` subpath keeps the `qrcode` and `jsqr` libraries out of a bundle that neither draws nor scans.

This is the layer that makes `<optical-receive>` tolerant of a shaky camera angle or a frame the reader missed. It does have limits: `decodePacket` returns `null` for a frame declaring more than 65,536 source blocks, a block size over 65,536 bytes, or a total length over 100 MiB. See [size and speed limits](/oat/#size-and-speed-limits) before assuming a transfer will be fast.
