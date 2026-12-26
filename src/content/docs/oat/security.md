---
title: Security model
description: What's actually verified, what the defaults allow, replay and expiry, the M6 unsafe-HTML break-glass path, trust-on-first-use, and the Trusted Types policy.
planet: oat
sidebar:
  order: 5
---

The receiver never delivers unverified bytes to the host application. Every artifact carries a digest, checked unconditionally, and an expiry, plus an optional Ed25519 signature.

## What the defaults allow

A `<optical-receive>` with no configuration:

- **accepts unsigned artifacts.** Add the `require-signature` attribute (or `verify="signature"`) to refuse them.
- **trusts any signer.** A valid signature proves the bytes weren't changed, not who sent them. Set `trustedPublicKeys`, or `requireExplicitTrust` to be asked about each new key.
- **grants no capabilities.** The default capability policy is empty. Set `capabilityPolicy` to allow some.
- **accepts every media type.** List the ones you expect in the `accept` attribute.
- **rejects expired and repeated artifacts.**

```ts
import { createCapabilityPolicy } from '@johnhenry/oat-protocol';

receiver.setAttribute('require-signature', '');
receiver.setAttribute('accept', 'text/plain,application/json');
receiver.trustedPublicKeys = [senderPublicKeyHex];
receiver.capabilityPolicy = createCapabilityPolicy(['ui.render.text', 'ui.action.submit']);
```

## Expiry, replay and session binding

Anyone who can see the sender's screen can record the frames and show them again later. Three checks limit that:

| Check | How it works | Rejection reason |
| --- | --- | --- |
| Expiry | `buildArtifact` sets `expiresAt` one hour ahead (`ttlMs` or `expiresAt` change it). An artifact without one is rejected unless you verify with `requireExpiry: false`. | `expired`, `expires-at-missing` |
| Replay guard | Each artifact has a random `nonce`. The element remembers the ones it has accepted, up to 1024, and keeps them across `reset()`. A page reload clears them. | `replayed`, `nonce-missing` |
| Session binding | Set `session-id` on the receiver; it then accepts only artifacts built with the same `sessionId`. | `session-mismatch` |

On `<optical-send>`, the attributes `session-id` and `ttl-ms` set the session and the lifetime:

```html
<optical-send session-id="room-42" ttl-ms="300000"></optical-send>
<optical-receive session-id="room-42"></optical-receive>
```

If you build the artifact yourself, pass both to `buildArtifact`:

```ts
import { buildArtifact } from '@johnhenry/oat-protocol';

const artifact = await buildArtifact({
  mediaType: 'text/plain',
  payload: new TextEncoder().encode('hello'),
  sessionId: 'room-42',
  ttlMs: 5 * 60_000,
  sign: { secretKey },
});
sender.sendArtifact(artifact);

receiver.sessionId = 'room-42'; // same as the session-id attribute
```

To persist or share the replay memory, assign your own `replayGuard` (an object with `has`, `add` and `size`). `createReplayGuard({ maxEntries })` from `@johnhenry/oat-protocol` makes another in-memory one. `receiver.replayGuard = null` turns replay detection off; expiry still applies.

## Four outcomes, always

A sender may *propose* a UI, but the receiver always owns rendering. The policy decision has exactly four outcomes:

- **reject** — verification failed
- **downgrade** — only the plain fallback view should be shown
- **accept-safe** — your app renders a sanitized or declarative view (the normal path); with `approvalPolicy` set to `prompt`, the receiver waits in `awaiting-consent` first
- **accept-unsafe** — the M6 break-glass profile (below), reachable only under a specific, deliberately narrow set of conditions

`<optical-receive>` reports the decision; [`@johnhenry/oat-ui`](/oat/ui/) does the rendering.

## M6: the unsafe-HTML break-glass path

`checkSandboxEligibility()` requires **all** of the following, or it downgrades to the fallback view:

1. A verified signature
2. The signer's public key on the receiver's **explicit** `trustedPublicKeys` list — a valid signature alone only proves *some* key signed it, not that it's a key you trust
3. The receiver deployment has separately opted in via `allowUnsafeHtml`

`<optical-receive>` applies these rules to its decision, and `mountSandboxedHtml()` checks them again: it takes an `eligibility` object and throws unless all three fields are `true`.

If eligible, the content runs inside a `sandbox="allow-scripts"` iframe with **none** of `allow-same-origin`, `allow-forms`, `allow-popups`, `allow-downloads`, or `allow-top-navigation` — plus a typed, rate-limited `postMessage` bridge, a high-visibility opt-in prompt, and a persistent kill switch.

**Known limitation, and how it's handled:** the sandbox's tokens don't gate self-navigation — a real gap in the browser's iframe sandbox model, not this library's bug. The host detects it out-of-band (watching for a second `load` event after the initial `srcdoc` render, which shouldn't happen) and tears the frame down immediately rather than let an un-enforced-CSP frame keep running.

## Trust-on-first-use (TOFU)

Because a signature carries its signer's public key inline, there's no separate key-exchange handshake — but that also means *any* key can sign, so trust has to be established somewhere. With `receiver.requireExplicitTrust = true`, a digest-valid, signature-valid artifact from a key not yet on `trustedPublicKeys` doesn't silently pass or silently fail — it surfaces as `oat-unknown-sender`, and your app resolves it explicitly:

```ts
import { renderTrustPrompt } from '@johnhenry/oat-ui';

receiver.requireExplicitTrust = true;
receiver.addEventListener('oat-unknown-sender', (e) => {
  renderTrustPrompt({
    container: document.querySelector('#prompt'),
    publicKeyHex: e.detail.publicKeyHex,
    onTrust: () => receiver.trustSenderAndContinue(),
    onReject: () => receiver.rejectUnknownSender(),
  });
});
```

`trustSenderAndContinue()` adds the key to the receiver's in-memory list. Store it yourself if it should survive a reload.

## Capabilities aren't authority

Effective capabilities are always `sender requested ∩ receiver policy ∩ user-approved grants`. A capability grant is a typed, receiver-mediated request the receiver's own app code chooses to act on — never remote code, never a DOM handle back to the sender. `checkCapability()` is meant to be re-checked at the point of use (e.g. right before building a downloadable `.ics` file), not trusted from the original grant payload.

## Side-effecting bootstrap functions require a trusted sender, not just a valid signature

`extractReleaseManifest`, `extractWebrtcBootstrapPayload`, and the `createAnswerArtifact`/`applyAnswerArtifact` pair (in `@johnhenry/oat-bootstrap`) trigger real side effects — an HTTP fetch, applying live WebRTC session data — so they enforce their own gate via `assertVerified()` rather than trusting every caller to check first: `valid`/`signatureValid` alone isn't enough (an unsigned artifact under `requireSignature: false` is still "valid", and anyone can self-sign with a freshly generated key), so `assertVerified()` also requires an explicit `senderTrusted` signal — true only when the signer is on the caller's own trust list (typically `verifyReceivedArtifact`'s `trustedPublicKeysHex`/`requireExplicitTrust`), never merely that *some* key signed the content. This mirrors the exact trust bar `checkSandboxEligibility()` already holds M6's unsafe-HTML path to, above — bootstrap side effects (a WebRTC session hijack, a manifest-driven fetch to a sender-chosen URL) are no less sensitive. Release-manifest URLs are additionally restricted to `https:` by default (`allowedUrlSchemes`) as an SSRF guard, mirroring the same allowlist approach `@johnhenry/oat-ui`'s sanitizer uses.

## Trusted Types

Hosts running `Content-Security-Policy: require-trusted-types-for 'script'` need to add `trusted-types oat-sandbox-srcdoc` (or `trusted-types *`) to their policy, or the M6 iframe's `srcdoc` assignment breaks under that CSP. The policy is defined in `@johnhenry/oat-ui`'s `trusted-types.ts` — this isn't optional configuration, it's required for M6 to function at all under a strict Trusted Types policy.
