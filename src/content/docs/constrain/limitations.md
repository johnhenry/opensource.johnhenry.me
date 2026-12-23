---
title: "Limitations"
description: "The size limits of constrain models and the things the library leaves to the caller."
sidebar:
  order: 16.5
---

These apply to the latest release. The linked pages give the details.

## Size limits

| Limit | Value | Past it |
| --- | --- | --- |
| Objects in a layout | 1 to 16 | `createLayout` throws |
| Rule groups in a model | 64 | `add` returns `limit-exceeded` |
| Members of a `span` | 2 to 16, at most 15 in a layout | the recipe throws |
| Variables in a `nonlinear()` model | 32 | the rule is refused as `invalid-input` |
| Entries in a [recording](/constrain/recording/) | 1000 by default, 100000 at most | the oldest are folded into the origin |

Layouts also keep every object at least `minSize` wide and high (48 by default), so
`edit('photo', { width: 10 })` is accepted as 48. `inset` (16 by default) is the minimum
distance to the container edge.

## Solving

- The default solver is affine: a product or ratio of two editable values needs
  [`nonlinear()`](/constrain/model/#local-nonlinear-expressions), which works on scalar
  models only. Layouts and palettes stay affine.
- `nonlinear()` is a local, iterative solver. Starting values can select a different
  solution, and a failure to find one does not prove that none exists. See
  [Choosing a solver](/constrain/solvers/).
- There is no search for the best arrangement in a live model. Packing and diagram routing
  are [worker runners](/constrain/runners/).

## Geometry and color

- Coordinates have their origin at the top left, with y growing down. Layouts do not flip for
  right-to-left writing and take no CSS lengths: convert before and after. See
  [Geometry and palettes](/constrain/geometry/).
- A palette edit that leaves sRGB is rejected; the solver does not look for another color
  inside the gamut. There is no contrast solver.

## Sync

[Sync](/constrain/sync/) has one writer. It does not merge concurrent edits, persist state or
authenticate the channel.

## Runtime

The package declares `engines.node` `>=26.0.0`. It runs in browsers as ES modules.
