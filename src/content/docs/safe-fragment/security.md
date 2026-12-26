---
title: "Security model"
description: "What safe-fragment guarantees, the pipeline step by step, and what is still yours, with every known gap linked to its issue."
sidebar:
  order: 8
---

:::note[Security review: signed off]
This was built end-to-end by AI agents against specifications and audits, and passes its own test suite in three engines,
including a differential mXSS fuzzer. Its security review was **signed off by the maintainer on 2026-10-01**
([safe-fragment#1](https://github.com/johnhenry/safe-fragment/issues/1); reviewer packet in the repository's `docs/review/`).
That is a maintainer sign-off, not an independent third-party audit. New findings are filed as new issues.
:::

## Security model

**What safe-fragment guarantees:**

- **Untrusted strings never reach an unsafe DOM sink.** `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `setHTMLUnsafe` (and
  equivalents) are never called with unsanitized input anywhere in this codebase: parsing and allowlist enforcement always
  happen together, in an inert document, before anything touches a live one. See
  [ADR 0001](/safe-fragment/decisions/#adr-0001-html-is-data-never-code).
- **Every render goes through a closed, versioned allowlist**, not a denylist, enforced by `enforceProfile()`. An element or
  attribute not explicitly listed in the active profile is removed (raw-text and embedding containers with their whole subtree,
  other disallowed elements unwrapped, identically in both engines;
  [ADR 0004](/safe-fragment/decisions/#adr-0004-one-behavior-for-disallowed-elements)), never "escaped and left in place." The
  output is rebuilt from fresh nodes.
- **URL filtering uses the platform `URL` parser, never regex**, on every URL-valued attribute including custom-element
  attributes, every `srcset` candidate, and the `srcset` value as a whole. `javascript:`, `data:`, `vbscript:`, and `file:` in markup are rejected under every shipped
  profile (whitespace, entity and case-obfuscated variants included; the one way a raster `data:image/*` URL reaches the output
  is from your own `resolveCid` under `email-v1`), and protocol-relative and backslash URLs inherit the
  *document's* scheme, not an assumed `https:`.
- **Two engines, one boundary.** The native Sanitizer API or a locked-down DOMPurify do the initial parse; the shared
  `enforceProfile()` pass then re-derives the allowed set from the profile. A corpus-wide test compares the two engines' output
  for the whole XSS corpus plus a benign corpus. See
  [ADR 0002](/safe-fragment/decisions/#adr-0002-native-sanitizer-with-a-dompurify-fallback-plus-a-shared-allowlist-pass).
- **`on*` attributes are always stripped**, even if a profile or custom element mistakenly lists one: a hardcoded backstop.
- **Reverse tabnabbing is closed:** `target` survives only as `_blank`, and a kept target always overwrites `rel` with
  `noopener noreferrer`.
- **DOM clobbering is closed:** every `id` is prefixed `user-content-` and every in-fragment reference rewritten, so content
  cannot create `window.scriptUrl` or shadow the host page's ids.
- **`ui-v1` is inert by construction:** `<button>` is forced to `type="button"`, and `data-*` is an explicit allowlist
  (`data-action`), never a wildcard (framework handler attributes like `data-hx-on:click` cannot ride through).
- **No "unsafe"/"trusted"/"allowScripts" escape hatch exists** anywhere in the public API. Built-in profiles are frozen; custom
  profiles are validated and cannot allow dangerous elements, `on*`/`style`, or dangerous schemes.
- **Importing this package never touches `window`/`document`/`HTMLElement`/`customElements`**: it is safe to `import` in Node or
  SSR.
- **The `src` fetch is disabled by default**, GET-only, same-origin unless allowlisted, redirect-refusing unless you opt in (and
  then re-validated), size-capped while streaming, time-limited until the body is read, and a stale fetch can never overwrite a
  newer render. See [Remote `src`](/safe-fragment/remote-src/).
- **Works under Trusted Types** (`require-trusted-types-for 'script'`): one DOMPurify instance, hence one `dompurify` policy, per
  window, and no Trusted-Types-gated sink is ever called with a string, so sanitizing produces zero violations and CSP reports in
  every engine (the native report's trade-off is in [Trusted Types and CSP](/safe-fragment/trusted-types-and-csp/)).
- **Bounded input:** `maxInputLength` (default 1,000,000 characters), `maxMarkupCount` (default 6,500 `<` characters or parsed
  elements) and `maxAttributesPerTag` (default 250) reject oversized sources with `SOURCE_TOO_LARGE` before parsing.

**What is still yours:**

- **Choosing the right profile.** Rendering attacker-controlled content under `ui-v1` (which, if you derive it
  so, allows classes and custom elements) when `article-v1` or `plain-text-v1` would do is a choice this library cannot make for you.
- **What your own custom elements do.** A derived profile lets your registered custom elements receive sanitized attribute
  values; what their `attributeChangedCallback` (or anything else) does with them is your code.
- **`<example-sandbox>`'s executable code is never sanitized, and is not meant to be.** It is a *separate* component for
  application-authored, trusted code samples; see [`<example-sandbox>`](/safe-fragment/example-sandbox/). Feeding it untrusted
  input is a misuse, not a bypass of `<safe-fragment>`.
- **Shadow DOM (`scope="shadow"`) is a styling convenience, not an isolation boundary**
  ([ADR 0003](/safe-fragment/decisions/#adr-0003-shadow-dom-is-not-a-security-boundary)).
- **Same-origin GETs from relative `img src`** under `article-v1`/`ui-v1`
  ([safe-fragment#6](https://github.com/johnhenry/safe-fragment/issues/6)) and **host selectors matched by the classes you
  allow** in a derived profile.
- **Cost under the limits**
  ([safe-fragment#5](https://github.com/johnhenry/safe-fragment/issues/5)): lower `maxMarkupCount`, `maxAttributesPerTag` and
  `maxInputLength` to what your content needs if you render untrusted content, above all for Safari.
- **Content-level risks this library cannot see:** a syntactically valid phishing link is not a code-execution bug. See
  [What this package does not protect against](#what-this-package-does-not-protect-against) below.
- **The native Sanitizer spec is still moving**
  ([safe-fragment#4](https://github.com/johnhenry/safe-fragment/issues/4)).

## The pipeline, precisely

```text
string -> size check -> engine (native setHTML | DOMPurify) -> enforceProfile() -> rebuild -> DocumentFragment
          "inert, roughly to profile,  "the actual allowlist"  "fresh nodes:     (detached; not yet
           in an inert document"                                 no hidden state"  inserted)
```

The same pipeline backs `<safe-fragment>` and the public `sanitizeToFragment()` and `sanitizeToFragmentSync()`.

1. **Source resolution.** Exactly one markup source per the documented precedence. In `strict` mode more than one is a hard
   `AMBIGUOUS_SOURCE` rejection. A non-string source is `INVALID_SOURCE` (never rendered as `[object Object]`).
2. **Profile resolution.** The `profile` must name a registered profile. An unknown or missing one is a hard `UNKNOWN_PROFILE`
   rejection: there is no implicit default, on purpose, because rendering *something* under a wrong-by-accident profile is worse
   than rendering nothing.
3. **`before-render`.** A cancelable event fires once the source and profile have validated, before any fetch or parse. A
   listener can veto with `preventDefault()` (`RENDER_ABORTED`; existing content is left alone).
4. **Fetch** (`src` only).
5. **Size check.** At most `maxInputLength` UTF-16 code units and, for `mode: "html"` profiles, at most `maxMarkupCount` `<`
   characters or parsed elements and `maxAttributesPerTag` attributes on one element, else `SOURCE_TOO_LARGE`.
6. **Sanitization.** `mode: "text"` profiles become a single `Text` node, with no HTML parser invoked. `mode: "html"` profiles use
   native `setHTML` when available, otherwise DOMPurify configured with an explicit allowlist derived from the profile (never its
   own defaults). Both engines parse inside an **inert document** (no browsing context, so nothing loads or runs; on Chromium it is
   made by a short-lived `about:blank` iframe, so that parsing reports no CSP violations, see
   [Where parsing happens](/safe-fragment/sanitize-api/#where-parsing-happens)), in body
   context, so the same input yields the same tree in both. Neither config needs to be perfect: step 7 is the boundary. What the
   engine removed is reported: DOMPurify via its `removed` log (minus its own scaffolding, the `<remove>` sentinel and the `<body>`
   wrapper, so a benign input reports nothing); native via a diff of a permissive second `setHTML` in the same inert document against
   its output. The native diff cannot see the engine's unconditional baseline removals (`<script>`, `<iframe>`, `on*`, `javascript:`
   URLs); see [ADR 0007](/safe-fragment/decisions/#adr-0007-no-trusted-types-gated-sink-is-ever-touched-even-for-the-report).
7. **`enforceProfile()`**, the authoritative allowlist pass, run identically regardless of engine:
   - strips comments and walks every element;
   - drops dangerous containers (`script`, `style`, `template`, `noscript`, `iframe`, `noembed`, `noframes`, `xmp`, `textarea`,
     `title`, `select`, `object`, `embed`, `svg`, `math`, ...), any element named in the profile's `dropElements`, and any
     element outside the HTML namespace (unless the profile opts in to [SVG or MathML](/safe-fragment/profiles/#svg-and-mathml-opt-in))
     **with their whole subtree**, and **unwraps** every other disallowed element (its text and allowed descendants stay);
   - removes any attribute not on the element's allowed list, with hard exceptions regardless of profile: any `on*` attribute plus
     `formaction`, `srcdoc`, `action` and `xlink:href` are always removed (under `svg: "static"`, a same-fragment
     `xlink:href` on an SVG element is kept); `style` is removed unless `allowStyleAttribute` (which
     `registerProfile` refuses and no built-in sets); `data-*` is kept only when named in `allowedDataAttributes` or the element's
     own list;
   - **checks every URL-valued attribute** (`src`, `href`, `srcset`, `imagesrcset`, `poster`, `action`, `formaction`,
     `xlink:href`, `background`, `ping`, `cite`, `data`, ...) through `checkUrl()`, whatever the profile's own `urlAttributes`
     says, including on custom elements; every `srcset` candidate must pass and `ping` is checked per token, and the whole value (and
     for `srcset` each comma-separated segment) is also checked as one URL, because splitting on whitespace turns `java<TAB>script:x`
     into the harmless candidate `java` while the URL parser strips the tab (`5561b98`); a disallowed or
     unparseable URL removes the attribute entirely rather than rewriting it to something "safe-looking";
   - resolves protocol-relative and backslash URLs against the document's own base, and rejects them where the base cannot resolve
     them (`about:blank`, `data:`);
   - removes **relative URLs on auto-loading attributes** when the profile sets `blockRelativeAutoLoadUrls`;
   - keeps only the `class` tokens the profile's `allowedClasses` names;
   - resolves `cid:` through `resolveCid` or removes it (`email-v1`);
   - drops attribute values that are markup to some parser (such as `-->` or `</style`), and values starting with `data:` or
     `javascript:` in attributes that are not URLs
     ([ADR 0008](/safe-fragment/decisions/#adr-0008-findings-of-the-mutation-xss-fuzzer));
   - normalizes `target` and forces `rel`, forces `<button>` to `type="button"`, and prefixes ids (`user-content-`), rewriting
     in-fragment references (`href="#x"`, `for`, `aria-controls`, `aria-labelledby`, `aria-describedby`, `aria-owns`,
     `headers`, `list`, ...) consistently. DOMPurify's own `SANITIZE_NAMED_PROPS` and `SANITIZE_DOM` are off, so ids are prefixed
     exactly once and both engines treat colliding values (`id="title"`, `<slot name="title">`) alike. A `name` on an element that
     creates named properties (`img`, `form`, `iframe`, `object`, `embed`, `a`, `area`, form controls; no built-in allows it, a
     derived profile can) is prefixed the same way, under every policy;
   - **`idPolicy: "keep-in-shadow"`** (opt-in, [ADR 0005](/safe-fragment/decisions/#adr-0005-component-templates-a-composition-profile-and-ids-kept-only-inside-a-shadow-root)) leaves ids and references as written. It is safe only when the fragment lands in a
     shadow root, where named access on `window` and `document` cannot see it. `<safe-fragment id-policy="keep-in-shadow">` rejects
     with `INVALID_OPTION` unless `scope="shadow"`; `sanitizeToFragment(html, { idPolicy: "keep-in-shadow" })` cannot see where you
     insert the result, so that guarantee is the caller's. Residual risk: a kept id can collide with one the component looks up itself,
     and the fragment is clobberable if you insert it into light DOM. Everything else is still enforced. Do not combine it with a
     derived profile that allows `form` controls or `name` for content you do not trust;
   - **`<style>` is not supported**, in any profile: it is dropped with its content ([ADR 0006](/safe-fragment/decisions/#adr-0006-style-is-a-non-goal)). Keep component stylesheets outside the
     sanitized template.
8. **Rebuild.** The enforced fragment is rebuilt from fresh `createElement` and `createTextNode` calls, copying only surviving
   attributes. A DOM node can carry hidden state no attribute check can see (a customized built-in's `is` value survives
   `removeAttribute("is")`), so after this pass the output is exactly the allowlisted tree.
9. **Insertion.** Only then does the profile-conformant fragment move into the live DOM, via `replaceChildren()` on a dedicated
   wrapper element. Nothing the engines parsed was ever in the live document, so no resource load started early.
10. **`render`** fires with the `SanitizationReport`; **`reject`** fires instead, with a stable code, if any step failed, and the
    previously rendered content is **cleared**.

## Cost and denial of service

All three limits reject with `SOURCE_TOO_LARGE` before either engine runs:

- **`maxInputLength`** (default 1,000,000): the length. The `src` fetch has its own, smaller byte cap (default 250,000).
- **`maxMarkupCount`** (default 6,500): the `<` characters, and also the elements the parser would create. Those can be many
  more than the tags, because the parser reopens formatting elements (`<b>`, `<font>`) that were not closed. Elements nested
  more than 100 deep count more than once: about 590 nested elements without end tags reach the default.
- **`maxAttributesPerTag`** (default 250): the attributes of one element. The cost of a tag grows with the square of their
  number.

`mode: "text"` profiles parse nothing, so the last two don't apply to them.

**The limits don't promise a time.** Each engine call blocks the main thread and can't be interrupted. Ordinary markup at the
limit took 27 ms or less in the repository's benchmark (Chromium). The slowest accepted input that a search found took 1.5 s in
Chromium with its own `setHTML` (2.2 s with DOMPurify), 2.5 s in Firefox with DOMPurify, and 1.5 s in WebKit.

**Safari is slower**: it has no `setHTML` and always takes the DOMPurify path. If you render untrusted content there, set
`maxMarkupCount` to 5,000 or lower. The measurements are in the repository's
[security model](https://github.com/johnhenry/safe-fragment/blob/main/docs/security-model.md#cost-and-denial-of-service).

## What is logged, and what is not

`SanitizationReport` (and the `reject` event's detail) never include the full original or sanitized markup. Each note carries the
element tag, the attribute name if any, a short stable `reason`, and a `snippet` of the offending *value* truncated to 60
characters (engine-level removals carry no snippet). This is deliberate: a report is diagnostic data an application might log or
send to telemetry, and logging an attacker-controlled payload by default is itself a risk (log injection, oversized entries,
persisting exactly the payload a review would want redacted).

Reasons you will see:

| Reason | Meaning |
| --- | --- |
| `removed-by-engine:native`, `removed-by-engine:dompurify` | The engine removed it before the profile pass. |
| `element-dropped:dangerous-container` | A raw-text or embedding container, or a `dropElements` match, removed with its content. |
| `element-dropped:foreign-namespace`, `element-dropped:foreign-misplaced`, `element-dropped:foreign-name-in-html`, `element-dropped:foreign-name-not-valid-here`, `element-dropped:text-only-container`, `element-unwrapped:text-only-container` | SVG and MathML placement and namespace rules. |
| `element-unwrapped:not-in-profile`, `element-unwrapped:custom-element-not-registered` | The element went; its content stayed. |
| `attribute-not-in-profile`, `data-attribute-not-allowlisted`, `class-not-allowlisted` | Not on the profile's lists. |
| `forbidden-attribute-class`, `style-attribute-disallowed` | Never allowed (`on*` and the other hard denials; `style`). |
| `attribute-value-markup-breakout`, `script-scheme-in-attribute` | The value was rejected. |
| `foreign-attribute-value-invalid`, `foreign-reference-not-same-fragment` | SVG or MathML value checks. |
| `disallowed-url-scheme:<scheme>`, `relative-url-on-auto-load` | URL checks. |
| `cid-resolved`, `cid-unresolved`, `cid-not-allowed-here` | `cid:` handling; `cid-resolved` is listed under `rewrittenUrls`. |

A note in `removedElements` means that element was removed; unwrapped elements still have their children in the output.

## What this package does not protect against

- **Host selectors matched by classes you allow.** `ui-v1` allows no class; the ones a derived profile names are only as safe as
  your stylesheet treats them. `part` is the same kind of styling hook for component templates.
- **CSP reports from the browser's own parser, if you set `inertRealm: "document"`** on Chromium.
- **Same-origin GET side effects from relative image URLs** under `article-v1`/`ui-v1`
  ([safe-fragment#6](https://github.com/johnhenry/safe-fragment/issues/6)); opt in to `blockRelativeAutoLoadUrls` via
  `deriveProfile`.
- **Content-level phishing and social engineering.** A sanitized `<a href="https://evil-but-syntactically-fine.example/">Your
  Bank</a>` is not a code-execution bug, and the library does not try to detect it.
- **Unbounded cost under the size cap on the DOMPurify path**
  ([safe-fragment#5](https://github.com/johnhenry/safe-fragment/issues/5)).
- **Anything inside `<example-sandbox>`.** Its entire purpose is running real code; its only guarantee is iframe-level isolation
  from the host page, not from the code it runs.
- **What your own custom elements do** with the sanitized attributes they receive.
- **SVG and MathML** are opt-in and partial, and `email-v1` has no CSS and loads remote `https:` images.
- **What a third-party audit would find.** The review was a maintainer sign-off.

## What still deserves review

Before trusting this with adversarial user content:

- **`src/sanitize/enforce.ts`, `src/sanitize/rebuild.ts` and `src/policy/url.ts`** are the security boundary; everything else is
  defense in depth around them. Also `src/policy/registry.ts`, which validates custom profiles.
- **Native Sanitizer API behavior per browser release** ([safe-fragment#4](https://github.com/johnhenry/safe-fragment/issues/4)).
- **The DOMPurify version.** It is pinned to an exact version because profile output stability depends on it. Review the
  dependency yourself before production use.
