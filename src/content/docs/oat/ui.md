---
title: UI proposals
description: Propose a UI from the sender, render it on the receiver with @johnhenry/oat-ui, and send a signed decision back.
planet: oat
sidebar:
  order: 4
---

An artifact can carry a UI proposal: what the sender would like shown, a plain-text fallback, and the capabilities it asks for. `<optical-receive>` verifies it and decides what is allowed. It renders nothing; that is what `@johnhenry/oat-ui` is for.

```sh
npm install @johnhenry/oat-ui @johnhenry/oat-receiver @johnhenry/oat-protocol
```

## Propose a UI

Give `<optical-send>` two `<template>` children before you set `source`:

```html
<optical-send id="sender" autostart ui-mode="safe-html" title="Join the guest network?">
  <template slot="proposal">
    <p>Network <b>guest</b>, valid today.</p>
    <form>
      <label>Device name <input name="device" value="my-phone"></label>
      <button data-optical-action="submit" data-optical-capability="ui.action.submit">Connect</button>
    </form>
  </template>
  <template slot="fallback">Credentials for the guest network.</template>
</optical-send>
```

```ts
sender.source = 'network: guest';
```

- `data-optical-action` makes an element report clicks. The actions are `approve`, `reject`, `submit` and `open-external`.
- `data-optical-capability` names a capability. Every one in the proposal is added to the list the sender requests.
- The fallback is read as markup source and shown as text, so keep it to plain words.

The element puts the proposal in a `safe-html` view. With `ui-mode="sandboxed-html"` it sends a `sandboxed-html` view instead, which a receiver shows only from a trusted, signed sender and with [its own opt-in](/oat/security/#m6-the-unsafe-html-break-glass-path); everybody else sees the fallback. For a declarative form or a media view, build the envelope yourself and pass it to `buildArtifact({ uiProposal })`, then `sender.sendArtifact(artifact)`.

## Render it on the receiver

```ts
import { createCapabilityPolicy } from '@johnhenry/oat-protocol';
import { renderSafeHtml, renderSafeView } from '@johnhenry/oat-ui';

const out = document.querySelector('#out');
receiver.capabilityPolicy = createCapabilityPolicy(['ui.action.submit']);

function onAction({ action, capability, data }) {
  if (capability && !receiver.checkCapability(capability)) return; // not granted
  console.log(action, data);
}

receiver.addEventListener('oat-ui-proposal', (e) => {
  const { proposal, decision } = e.detail;
  const context = { proposalId: proposal.proposalId };
  if (decision.outcome === 'accept-safe') {
    const view = proposal.preferredView;
    if (view.kind === 'safe-html') {
      renderSafeHtml(out, { ...view, sanitizationProfile: 'forms' }, context, onAction);
    } else {
      renderSafeView(out, view, context, onAction);
    }
  } else if (decision.outcome === 'downgrade') {
    renderSafeView(out, proposal.fallbackView, context, onAction);
  }
});
```

`renderSafeHtml` uses the view's `sanitizationProfile`, which the sender chose. Pass your own, as above, if you want to decide it.

A capability is granted when your policy allows it **and** it has been approved, either through `autoApprove` or after the user agrees:

```ts
import { renderCapabilityPrompt } from '@johnhenry/oat-ui';

receiver.addEventListener('oat-ui-proposal', (e) => {
  const { proposal, decision } = e.detail;
  if (decision.outcome !== 'accept-safe' || !proposal.requestedCapabilities.length) return;
  renderCapabilityPrompt({
    container: document.querySelector('#consent'),
    proposal,
    onDecision: (approved, accepted) => {
      if (accepted) receiver.approveCapabilities(approved);
    },
  });
});
```

`approveCapabilities()` returns the updated decision and fires no event.

To hold the whole proposal until the user agrees, set `receiver.approvalPolicy = { 'safe-html': 'prompt' }`. The receiver then fires `oat-consent-required` instead, and `confirmProposal()` or `dismissProposal()` settles it.

## Send a decision back

The receiver can report what happened, signed with its own key, as another artifact. It can travel by any route, including a second sender and receiver pair:

```ts
// on the receiving device, after oat-ui-proposal
const { secretKey } = generateSigningKey();
const reply = await receiver.buildDecisionArtifact({ secretKey });
replySender.sendArtifact(reply);

// on the original sending device
replyReceiver.addEventListener('oat-artifact', async (e) => {
  const { artifact, verification } = e.detail;
  const decision = await extractUiDecision(artifact, verification);
  console.log(decision.status, decision.grantedCapabilities, decision.deniedCapabilities);
});
```

`generateSigningKey` and `extractUiDecision` come from `@johnhenry/oat-protocol`. `extractUiDecision` refuses an unsigned decision. A valid signature still only proves that some key signed it, so set `replyReceiver.trustedPublicKeys` to the key you expect.

## Sanitization profiles

| Profile | Allows |
| --- | --- |
| `text-only` | Headings, paragraphs, lists, emphasis, code, quotes |
| `strict` | The above and links |
| `rich-text` | `strict` plus tables and images |
| `forms` | `strict` plus form controls |
| `media` | `rich-text` plus video and audio |
| `custom` | Your own rules, passed as the last argument; nothing without them |

Scripts, styles, frames, event-handler attributes and URL schemes other than `http`, `https`, `mailto` and `tel` are removed. `sanitizeHtml(html, profile)` returns the cleaned `DocumentFragment` if you want to place it yourself.

## Sandboxed HTML

For a `sandboxed-html` view that passed [the three conditions](/oat/security/#m6-the-unsafe-html-break-glass-path), the outcome is `accept-unsafe`. Show the warning first, then mount:

```ts
import { renderUnsafeOptInPrompt, mountSandboxedHtml } from '@johnhenry/oat-ui';

receiver.addEventListener('oat-ui-proposal', (e) => {
  const { proposal, decision } = e.detail;
  if (decision.outcome !== 'accept-unsafe' || proposal.preferredView.kind !== 'sandboxed-html') return;
  const container = document.querySelector('#out');
  renderUnsafeOptInPrompt({
    container,
    originLabel: proposal.origin.label ?? proposal.origin.id,
    onActivate: () => {
      mountSandboxedHtml(container, {
        view: proposal.preferredView,
        eligibility: {
          signatureValid: receiver.verification.signatureValid === true,
          senderTrusted: receiver.verification.senderTrusted,
          allowUnsafeHtml: receiver.allowUnsafeHtml,
        },
        onRequest: (request, respond) => {
          if (request.type !== 'request.capability') return;
          const allowed = receiver.checkCapability(request.capability);
          respond({ type: 'capability.result', requestId: request.requestId, capability: request.capability, allowed });
        },
      });
    },
    onCancel: () => container.replaceChildren(),
  });
});
```

`mountSandboxedHtml` returns `{ iframe, destroy }`. `createIframeBridge` and `parseRemoteUiRequest` are the message layer it uses, exported if you host the frame yourself.
