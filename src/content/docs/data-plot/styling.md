---
title: "Styling"
description: "The selectors and CSS custom properties of data-plot's frame, marks, lines, axes, legend, and faces."
sidebar:
  order: 4
---

Everything a plot draws is in the light DOM, and every rule in `index.css` is
wrapped in `:where()`, so it has no specificity and any rule of yours wins.

## The frame

| Selector or property | Effect |
|---|---|
| `data-plot` | The frame: `position: relative` |
| `--plot-height` | Its height. Default `300px` |
| `--plot-margin` | Space around the plotting area, like `inset`. Default `16px 16px 32px 48px` |
| `table[data-plot-source]` | A table inside a plot: hidden visually, still read aloud |

```css
data-plot {
  --plot-height: 420px;
  --plot-margin: 24px 16px 40px 72px; /* room for long y labels */
}
```

## Marks and lines

| Selector | Matches |
|---|---|
| `plot-marks > .plot-dot` | The default mark, when there is no template |
| `plot-line path` | A series' line, with `--color` |
| `plot-line path[data-series="Oslo"]` | One series, by its `color` value |

Your own marks are styled with whatever class your template gives them. The
properties they receive are listed in
[Marks and layers](/data-plot/marks/#what-a-mark-gets).

## Axes

| Selector | Matches |
|---|---|
| `.plot-tick` | A tick label, at `--at` (0–1) |
| `.plot-gridline` | A gridline, with `grid` |
| `.plot-axis-label` | The axis `label` |

## Legend

| Selector or property | Effect |
|---|---|
| `.plot-legend-label` | The legend's `label` |
| `.plot-legend-item` | One category |
| `.plot-swatch` | Its color square, with `--color` |
| `.plot-ramp` | The gradient for numbers, with `--low` and `--high` |
| `--plot-ramp-low`, `--plot-ramp-high` | Replace the gradient's ends |
| `--plot-ramp` | Replace the whole background |

```css
plot-legend {
  --plot-ramp: linear-gradient(to right, red, yellow, green);
}
```

The `--plot-ramp` properties change only the legend. To change the colors of
the marks, use `color-low` and `color-high` on `<data-plot>`.

## Faces

Load `chernoff-face/index.css` (see [Install](/data-plot/#install)), then set
`--chernoff-face-fill` and `--chernoff-face-stroke`. The parts of a face are
`.face`, `.eye`, `.pupil`, `.brow`, `.nose`, and `.mouth` (which has
`data-open` when the mouth is open).

```css
chernoff-face {
  inline-size: 64px;
  block-size: 64px;
  --chernoff-face-fill: gold;
}
```
