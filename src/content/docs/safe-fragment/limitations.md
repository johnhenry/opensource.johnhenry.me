---
title: "Limitations and traps"
description: "Known gaps and traps in safe-fragment, traps first, linked to their issues and ADRs, plus what is solid and what is not a goal."
sidebar:
  order: 9
---

Traps first: the gaps and surprises a reader cannot recover from the API alone. The package is published on npm. Its security
review was signed off by the maintainer on 2026-10-01 ([safe-fragment#1](https://github.com/johnhenry/safe-fragment/issues/1));
that is a maintainer sign-off, not an independent third-party audit. Read this page before relying on it. The positive guarantees are on
[Security model](/safe-fragment/security/).

## Known gaps

Issues are in [johnhenry/safe-fragment](https://github.com/johnhenry/safe-fragment/issues).

- **The security review was not independent.** It was signed off by the maintainer
  ([safe-fragment#1](https://github.com/johnhenry/safe-fragment/issues/1)).
- **`email-v1` has no CSS.** A preheader hidden with `style="display:none"` becomes visible text, and remote `https:` images
  load, tracking pixels included ([`email-v1`](/safe-fragment/profiles/#email-v1)).
- **SVG and MathML are opt-in and partial**: no animation, `image`, `foreignObject`, filters or `style`
  ([SVG and MathML](/safe-fragment/profiles/#svg-and-mathml-opt-in)).
- **`<use>` differs by engine**: the native engine removes it, DOMPurify keeps a same-fragment one.
- **The native Sanitizer API spec is still moving**; only Chromium (and, per CI, Firefox) ship `setHTML`, and Safari takes the
  DOMPurify path ([safe-fragment#4](https://github.com/johnhenry/safe-fragment/issues/4)).
- **Sanitizing a lot of markup blocks the page, and some markup costs more than linearly**, on both engines. `maxMarkupCount`
  (default 6,500) and `maxAttributesPerTag` (default 250) reject such input with `SOURCE_TOO_LARGE` before an engine runs.
  They limit the amount of markup and do not guarantee a time. An ordinary document of more than about 3,250 elements is
  rejected too, until you raise the limit
  ([Cost and denial of service](/safe-fragment/security/#cost-and-denial-of-service)).
- **`article-v1`/`ui-v1` keep relative `img src`**, a credentialed same-origin GET the moment the content renders; opt in to
  `blockRelativeAutoLoadUrls` ([safe-fragment#6](https://github.com/johnhenry/safe-fragment/issues/6)).
- **`ui-v1` and `component-template-v1` remove every `class`** until you derive a profile with `allowedClasses`. The classes you
  name can match the host page's selectors, so choose them with its stylesheet in mind
  ([Class allowlist](/safe-fragment/profiles/#class-allowlist)).
- **`<style>` is not supported** in any profile (dropped with its content): sanitizing CSS is a separate, larger security
  surface ([ADR 0006](/safe-fragment/decisions/#adr-0006-style-is-a-non-goal), [safe-fragment#11](https://github.com/johnhenry/safe-fragment/issues/11)). Keep component stylesheets outside the
  sanitized template; see [Styles](/safe-fragment/profiles/#styles).
- **The native path's report cannot count the engine's own unconditional removals** (`<script>`, `<iframe>`, `on*` handlers,
  `javascript:` URLs; [safe-fragment#8](https://github.com/johnhenry/safe-fragment/issues/8), [ADR 0007](/safe-fragment/decisions/#adr-0007-no-trusted-types-gated-sink-is-ever-touched-even-for-the-report)): counting them needs a
  Trusted-Types-gated parse, which this package never makes, so sanitizing produces zero CSP violations. It lists everything the
  profile removed, and on DOMPurify the log also includes those baseline removals.

## Traps

### Rendering

- **There is no default profile.** A missing or unknown `profile` rejects with `UNKNOWN_PROFILE`; nothing renders.
- **A rejected render clears what was on screen.** Content never stays under a profile or source the element no longer claims.
  The one exception is a `before-render` veto (`RENDER_ABORTED`), which leaves existing content alone.
- **`render()` never rejects.** Check `result.status`, not a `catch`. `superseded` is not a failure, and emits no event.
- **A disallowed element's text survives; a dangerous container's content never does.** `<marquee>b</marquee>` becomes `b`, but
  the contents of `<script>`, `<style>`, `<template>`, `<textarea>` and the like are dropped with the element
  ([ADR 0004](/safe-fragment/decisions/#adr-0004-one-behavior-for-disallowed-elements)).
- **Unregistered custom elements are unwrapped, not kept.** Allow them by deriving a profile, and register your element
  definitions yourself.
- **Ids are rewritten.** Every surviving `id` is prefixed `user-content-`, so `document.getElementById("x")` will not find
  content authored as `id="x"`. Opt out with `idPolicy: "keep-in-shadow"` only when the fragment goes into a shadow root
  (`<safe-fragment>` rejects it with `INVALID_OPTION` under `scope="light"`; `sanitizeToFragment` cannot check, so it is yours).
  `name` on elements that create named properties is namespaced under every policy.
- **A git install needs the `dompurify` import map too.** `prepare` builds `dist/` ([getting started](/safe-fragment/getting-started/#install)),
  but `dist/index.js` still does a bare `import("dompurify")`.
- **`<button>` is always `type="button"`, `data-*` is an allowlist.** `data-action` is the only one `ui-v1` allows.
- **`scope="shadow"` is not isolation** ([ADR 0003](/safe-fragment/decisions/#adr-0003-shadow-dom-is-not-a-security-boundary)).
- **The legacy `content` attribute** is the lowest-precedence source and logs a `console.warn`.
- **`outputLength` in the report is approximate.**

### Sanitizer loading

- **No bundler, no import map: Safari renders nothing.** The fallback's `import("dompurify")` is a bare specifier. Without a
  mapping the render rejects with `SANITIZER_UNAVAILABLE`. See the
  [import map](/safe-fragment/getting-started/#no-bundler-the-import-map), and pin the exact `dompurify` version the release
  pins.
- **`sanitizeToFragmentSync` throws `SANITIZER_NOT_READY`** where no engine is ready synchronously. It fails closed. Call
  `await preloadSanitizer()` first.
- **On raw-file CDNs, list `dompurify` explicitly** when generating an import map with mport, or pass `--dependencies` (`build(specs, { dependencies: true })`) to let mport add it.

### Profiles

- **Built-in profiles cannot be modified or replaced.** `registerProfile` on a built-in or already-registered name throws
  `INVALID_PROFILE`; derive a new name.
- **A `-v<N>` name suffix must match `version`.** Changing the suffix when deriving without setting `version` fails with
  `PROFILE_MISMATCH`.
- **A profile can only narrow or extend within the validated envelope.** No dangerous elements (`<select>` and `<textarea>`
  among them), `on*`/`style`, or dangerous
  schemes can be registered, and there is no wildcard `data-*`.
- **`deriveProfile` replaces `customElements`** rather than merging them.

### Remote `src`

- **`src` is disabled by default.** Without the fetch capability enabled it rejects with `FETCH_DISABLED`.
- **Redirects are refused by default**, and with `followRedirects` the final origin is re-checked.
- **`FETCH_ABORTED` and `FETCH_SUPERSEDED` are only on the `render()` result**, never events: an abort you caused is not a
  failure.

### Packaging

- **Loading both the ESM and CJS builds is supported.** The profile registry, DOMPurify loader and instance cache live on a
  `Symbol.for` key on `globalThis` and are shared by both builds, so a profile registered through one is visible to the other,
  and `instanceof SafeFragmentError` works across them. Do not add other module-level mutable state if you fork.
- **`loading="lazy"` falls back to eager rendering** when `IntersectionObserver` is missing, rather than never rendering.

## What is solid

Implemented and covered by the Vitest Browser Mode suite (real Chromium, WebKit and Firefox; the Firefox run is CI-only), including
the adversarial XSS corpus and a benign-content corpus compared across both sanitization engines:

- The sanitizer pipeline (both engines, `enforceProfile`, rebuild), the report, and the public `sanitizeToFragment` API.
- `plain-text-v1`, `article-v1`, `ui-v1`, `email-v1`, `component-template-v1`; custom profiles via `registerProfile`.
- `<safe-fragment>`'s lifecycle, `render()` results, events, shadow and light scope, `loading="lazy"`.
- The `src` fetch capability model.
- `<example-sandbox>`, including a direct isolation-proof test and Trusted Types support.

"Solid" means tested by the project's own suite, not audited by a third party
([safe-fragment#1](https://github.com/johnhenry/safe-fragment/issues/1)).

## Not goals

- A trusted or unsafe fast path. Assign trusted markup yourself with the platform's own APIs, in your own code.
- Detecting phishing links and other content-level abuse.
- Isolating or sandboxing what your own custom elements do.
- Running or vetting executable code; that is `<example-sandbox>`, for trusted samples only.
