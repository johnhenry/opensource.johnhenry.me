---
title: "Browser support and limitations"
description: "Which browser features domkit relies on, what happens when one is missing, and the known limits of the elements."
sidebar:
  order: 7
---

domkit's browser tests run in Chromium, Firefox, and WebKit. It ships source
as ES modules, with no build step and no transpiled fallback.

## Features that depend on the browser

| Feature | Used by | Without it |
|---|---|---|
| [CSS Custom Highlight API](https://developer.mozilla.org/docs/Web/API/CSS_Custom_Highlight_API) (Chromium, Safari 17.2+, Firefox 140+) | `<code-color>`, `<code-editor>` | Code shows uncolored; editing still works |
| [Invoker commands](https://developer.mozilla.org/docs/Web/API/Invoker_Commands_API) on buttons (`commandfor`, `command`) | Buttons that drive `<tabbed-ui>`, `<attribute-cycler>`, `<frame-timer>`, `<draw-svg>`, `<drill-menu>` | domkit does not polyfill them, so such a button does nothing. `<hot-key>`, `<swipe-input>`, and `<gamepad-input>` send their commands from script and do not need it |
| `<dialog closedby>` | `<hot-key>` | `<hot-key>` polyfills `closedby="any"` and `"none"` for a `<dialog>` it wraps |
| Popover API | `<infinite-combo-box>` | The result list is not moved to the top layer |

## Limitations

- **`<code-editor>` and virtual keyboards.** IMEs that report
  `"Unidentified"` in `keydown` (some Android keyboards), and IME
  composition, get plain textarea behavior: no auto-closing or auto-indent.
- **Highlighting is not a parser.** The tokenizer covers JavaScript, CSS,
  and HTML. TypeScript and JSON are colored as JavaScript.
- **`<draw-svg>` and reduced motion.** With `prefers-reduced-motion: reduce`,
  nothing animates and the drawing is shown as written.
- **Gamepads.** A browser exposes a controller only after its first button
  press.
