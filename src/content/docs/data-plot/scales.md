---
title: "Scales and color"
description: "How a data-plot chooses a linear or banded scale, pins domains, treats numbers as categories, and colors marks."
sidebar:
  order: 3
---

The plot builds one scale per channel its layers use (`x` with `x2`, `y`
with `y2`, `color`, `size`), across every layer's rows. The scales from the
last draw are on `plot.scales`.

## Position

A field whose values are all numbers gets a **linear** scale from smallest to
largest, rounded outward to whole tick steps. Anything else gets a **banded**
scale: one equal band per distinct value, in order of appearance. On y, bands
read top to bottom. Empty cells are ignored.

| Attribute | Effect |
|---|---|
| `x-domain`, `y-domain` | The ends of a linear scale: `"0 100"`, or `"0 auto"` to pin one end |
| `x-type`, `y-type` | `band`: numbers are categories. `linear`: plot only the numbers. `auto` (default): decide from the values |
| `x-padding`, `y-padding` | The share of each band left empty, 0–1. Default 0.2 |

Bars usually want `y-domain="0 auto"`, so their heights start at zero.

Years and ids are numbers that are really categories:

```html
<data-plot x-type="band" y-domain="0 auto">
  <table>
    <thead><tr><th>year</th><th>sales</th></tr></thead>
    <tbody>
      <tr><td>2024</td><td>30</td></tr>
      <tr><td>2025</td><td>42</td></tr>
    </tbody>
  </table>
  <plot-axis scale="x"></plot-axis>
  <plot-marks x="year" y="sales"></plot-marks>
</data-plot>
```

On a banded scale, ticks print the categories as written (`2024`). Ticks on a
linear scale and legend ends print numbers with `toLocaleString()`, so a year
on a linear axis reads `2,024` in an English locale.

## Color

`color` sets `--color` on each mark. The scale depends on the values:

- **Categorical** for text: a ten-color palette, in order of appearance. An
  eleventh category starts over at the first color.
- **Sequential** for numbers: a ramp between two colors, from the smallest
  value to the largest. `--color` is a CSS `color-mix()` of the two.

| Attribute | Effect |
|---|---|
| `color-type` | `categorical`: each distinct number gets its own palette color. `sequential`: a ramp (numbers only). `auto` (default) |
| `color-low` | The ramp's low end: any CSS color, including `var(--name)`. Default `#d7e5f5` |
| `color-high` | The ramp's high end. Default `#1f4e99` |

```html
<data-plot color-low="white" color-high="crimson">
  <table>
    <thead><tr><th>day</th><th>errors</th></tr></thead>
    <tbody>
      <tr><td>Mon</td><td>2</td></tr>
      <tr><td>Tue</td><td>9</td></tr>
    </tbody>
  </table>
  <plot-marks x="day" y="errors" color="errors"></plot-marks>
  <plot-legend label="errors"></plot-legend>
</data-plot>
```

## Size

`size` sets `--size` from 0 (smallest value) to 1 (largest). The default dot
turns it into a diameter of 8 to 24 pixels. Your own marks can use it any way
CSS can.

## From script

Each attribute has a property: `plot.yDomain`, `plot.xType`,
`plot.colorType`, `plot.colorLow`, `plot.xPadding`, and so on.
