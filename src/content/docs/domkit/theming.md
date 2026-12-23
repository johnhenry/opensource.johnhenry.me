---
title: "Theming"
description: "Style domkit elements: the shared tokens in theme.css, the per-element custom properties, and the syntax-highlight names."
sidebar:
  order: 6
---

domkit elements render in the light DOM, so ordinary CSS selectors reach
everything. The stylesheets are optional: each element has its own
`index.css`, and all of them read one shared set of custom properties.

## Shared tokens

Without `theme.css`, each `index.css` falls back to defaults based on
`currentColor`. Load it for ready-made values, or set the tokens yourself
to theme every domkit element at once:

```html
<link rel="stylesheet" href="https://unpkg.com/@johnhenry/domkit/theme.css" />
<style>
  :root { --domkit-accent: rebeccapurple; --domkit-radius: 0; }
</style>
```

| Property | Used for | Value in `theme.css` |
|---|---|---|
| `--domkit-accent` | Selection, focus, and emphasis | `light-dark(#0b6bcb, #6cb6ff)` |
| `--domkit-highlight` | Background of selected or active items | 15% of the accent |
| `--domkit-border` | List borders and tab underlines | 25% of `currentColor` |
| `--domkit-radius` | Corners of lists, popups, and items | `0.375em` |
| `--domkit-focus-ring` | Keyboard focus, used as an `outline` | `2px solid` accent |
| `--domkit-surface` | Popup background | `Canvas` |
| `--domkit-surface-text` | Popup text | `CanvasText` |
| `--domkit-disabled-opacity` | Disabled things | `0.5` |

The colors use `light-dark()`, so they follow the page's `color-scheme`.

The CDN URL for a stylesheet is on unpkg. esm.sh serves the `.mjs` modules,
but not the stylesheets at these paths. With a bundler, import them from the
package: `import "@johnhenry/domkit/theme.css"`.

## Per-element properties

| Property | Element | What it does |
|---|---|---|
| `--domkit-tab-gap` | `<tabbed-ui>` | Space between tabs (`index.css`) |
| `--domkit-tab-padding` | `<tabbed-ui>` | Padding inside a tab (`index.css`) |
| `--domkit-select-size` | `<stylable-select>` | Visible rows; set from the `size` attribute |
| `--domkit-code-editor-rows` | `<code-editor>` | Minimum height in lines; set from the `rows` attribute |

## State hooks

Style state through the attributes the elements set, for example
`[role="tab"][aria-selected="true"]` in `<tabbed-ui>`, `[data-active]` on
the keyboard-active option of `<stylable-select>` and
`<infinite-combo-box>`, and `code-color:state(highlighted)`.

## Syntax highlighting

`<code-color>` and `<code-editor>` share one set of named highlights.
Override them with `::highlight()`:

```css
::highlight(domkit-keyword) { color: crimson; }
::highlight(domkit-comment) { color: gray; }
```

The names are `domkit-comment`, `domkit-keyword`, `domkit-string`,
`domkit-number`, `domkit-function`, `domkit-property`, `domkit-tag`, and
`domkit-attribute`. `::highlight()` accepts only a few properties, such as
`color`, `background-color`, `text-decoration`, and `text-shadow`.
