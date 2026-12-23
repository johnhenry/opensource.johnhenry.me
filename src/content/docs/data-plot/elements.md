---
title: "Elements"
description: "What each data-plot element does beyond its attribute list: defaults, ordering, clamping, and drawing outside a plot."
sidebar:
  order: 5
---

The [Reference](/data-plot/reference/) lists every attribute. These are the
behaviors it doesn't show.

## `<data-plot>`

Holds the data and the scales and draws every layer inside it. Several
changes in one task draw once. `render` fires after each draw; `error` fires
when a source can't be read, and the last drawing stays.

## `<plot-marks>`

One element per row. A row with no position on a positioned axis gets no
mark. Without a `<data-plot>` around it there are no positions, only `color`
and the template bindings: a grid of glyphs, or a waffle chart, laid out by
your CSS.

## `<plot-line>`

One path per value of `color`, or one path in all. Points are joined in x
order, not row order. It needs a plot's scales, so outside a plot it draws
nothing. It draws no points; add a `<plot-marks>` with the same `x` and `y`
for dots.

## `<plot-axis>`

`scale` is `x` (default) or `y`. `ticks` is a target, not an exact count: the
default aims for 6 on x and 5 on y, at steps of 1, 2, or 5 × 10ⁿ. A banded
scale gets one tick per category.

## `<plot-legend>`

A swatch per category, or a gradient with its two ends for numbers. It stays
empty when no layer has a `color`. Inside a plot it sits at the top right.

## `<chernoff-face>`

Every feature is a number from 0 to 1. Values outside the range are clamped,
and missing or non-numeric ones are 0.5. It has `role="img"`, and unless you
give it an `aria-label` or `aria-labelledby` it writes a label listing the
features that aren't 0.5. It works on its own, with no plot:

```html
<chernoff-face smile="0.9" eye-size="0.7" aria-label="Q3: well ahead of plan"></chernoff-face>
<chernoff-face smile="0.2" brow-slant="0.1" aria-label="Q4: behind"></chernoff-face>
```
