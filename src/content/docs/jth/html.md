---
title: "HTML DSL"
description: "The h-* operators of @johnhenry/jth-html: build an HTML tree on the stack and render it to a string."
sidebar:
  order: 9
---

`@johnhenry/jth-html` adds operators that build HTML nodes on the stack. A
program opts in with an import:

```jth
::import "@johnhenry/jth-html";

#[ "Hello" h-text ] "h1" h-tag h-render peek;   // <h1>Hello</h1>
```

## Operators

| Operator | Stack effect | What it does |
|---|---|---|
| `h-tag` | block, `"tag"` → element | Runs the block on a new stack; what it leaves becomes the children |
| `h-<tag>` | block → element | Shorthand: `h-ul` is `"ul" h-tag` |
| `h-text` | value → text node | Escaped on render |
| `h-raw` | value → raw node | Not escaped |
| `h-frag` | block → fragment | Children with no wrapping element |
| `h-void` | `"tag"` → element | Element without children |
| `h-attrs` | element, object → element | Merges attributes onto the element |
| `h-render` | node → string | Renders the tree |

```jth
::import "@johnhenry/jth-html";

#[ #[ "one" h-text ] h-li #[ "two" h-text ] h-li ] h-ul h-render peek;
// <ul><li>one</li><li>two</li></ul>

#[ "a & b" h-text ] "p" h-tag { "class" "note" "hidden" true } h-attrs h-render peek;
// <p class="note" hidden>a &amp; b</p>
```

An attribute set to `true` renders as a bare name, and `false` leaves it out.
Void elements such as `br` and `meta` render without a closing tag.

## Escaping

Text and attribute values are escaped. `h-raw` output is inserted as it is, so
never give it untrusted input. Escaping covers text and values only: write tag
and attribute names in your program, and do not build them from input.

## In a sandbox

The `h-*` operators are not part of jth-stdlib, so jth-eval's `"restricted"`
mode does not allow them. List them by name; see
[Sandboxing](/jth/embedding/#sandboxing).

## From JavaScript

The package also exports `render`, `createElement`, `createText`, `createRaw`,
`createFragment`, `escapeHtml`, and `registerHTML`.
