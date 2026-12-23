---
title: "JavaScript API"
description: "data-plot's exports besides the elements: the classes, the scale functions, the table and datalist readers, and FEATURES."
sidebar:
  order: 7
---

`@johnhenry/data-plot` exports the classes without registering them (use
`global.mjs` to register). It needs a browser: the classes extend
`HTMLElement`.

```js
import {
  DataPlot, PlotMarks, PlotLine, PlotAxis, PlotLegend, ChernoffFace, // element classes
  PlotLayer, DataLayer, // bases for your own layers
  linear, band, position, color, nice, ticks, extent, // scales
  readTable, readDatalist, readSource, // readers
} from "@johnhenry/data-plot";
import { FEATURES } from "@johnhenry/data-plot/chernoff-face";
```

## Scales

A scale is a function from a value to a position from 0 to 1 (for `color`, to
a CSS color). It also has `type` (`"linear"`, `"band"`, `"categorical"`, or
`"sequential"`), `domain`, and `ticks(count)`. Position scales have
`bandwidth` (0 when linear).

| Function | Returns |
|---|---|
| `linear([min, max])` | A linear scale. Non-numbers map to `NaN` |
| `band(values, padding = 0.2)` | A band per distinct value; each maps to its band's center |
| `position(values, domain?, padding?, type?)` | What a plot uses for x and y: linear if all values are numbers, else banded. `domain` is a string like `"0 auto"` |
| `color(values, { palette?, low?, high?, type? })` | What a plot uses for color: categorical or sequential |
| `nice([min, max], count = 6)` | `[min, max]` widened to whole tick steps |
| `ticks([min, max], count = 6)` | Evenly stepped numbers |
| `extent(values)` | `[smallest, largest]` of the finite numbers, or `[0, 1]` if there are none |

```js
linear([0, 100])(25); // 0.25
band(["a", "b"])("b"); // 0.75
nice([3, 97]); // [0, 100]
ticks([0, 1], 5); // [0, 0.2, 0.4, 0.6, 0.8, 1]
extent([5, "x", -2]); // [-2, 5]
position([3, 97]).domain; // [0, 100]
color(["a", "b"])("b"); // "#efb118"
```

## Readers

| Function | Returns |
|---|---|
| `readTable(table, { columnField?, valueField? })` | A `<table>`'s rows as objects; both options read a grid table |
| `readDatalist(datalist)` | A row per `<option>`: `label`, `value`, and its `data-*` |
| `readSource(element, shape?)` | Any of the three source elements. Throws on bad JSON |

```js
const table = document.createElement("table");
table.innerHTML = "<tr><th>city</th><th>mm</th></tr><tr><td>Rome</td><td>67</td></tr>";
readTable(table); // [{ city: "Rome", mm: 67 }]
```

## Faces

`FEATURES` maps each feature's attribute name to what 0 and 1 mean
(`FEATURES.smile` is `"frown → smile"`). On an element, `face.features` reads
all ten at once in camelCase, and assigning an object writes the ones you
include:

```js
const face = document.createElement("chernoff-face");
document.body.append(face);
face.features = { smile: 0.9, eyeSize: 0.7 };
face.features.smile; // 0.9
```

## Elements and layers

Properties mirror attributes; see the [Reference](/data-plot/reference/). To
write a layer of your own, see
[A new layer](/data-plot/marks/#a-new-layer).
