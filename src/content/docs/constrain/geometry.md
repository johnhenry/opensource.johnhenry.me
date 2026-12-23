---
title: "Geometry and palettes"
description: "createLayout, the Point, Size and Rect types, the coordinate convention, and OKLCH createPalette."
sidebar:
  order: 4
---

## Layouts

`createLayout({ bounds, objects, inset?, minSize? })` models up to 16 named rectangles
inside a container. `layout.refs.photo` (or `layout.object('photo')`) gives a read-only
reference with `x`, `y`, `width`, `height` plus derived `left`, `top`, `right`, `bottom`,
`centerX` and `centerY`. `layout.container` has the same names for the canvas.

```js
import { createLayout, equal, share } from '@johnhenry/constrain';

const layout = createLayout({
  bounds: { width: 760, height: 420 },
  objects: {
    photo:   { x: 32,  y: 60, width: 140, height: 90 },
    caption: { x: 196, y: 60, width: 140, height: 80 },
  },
});
const { photo, caption } = layout.refs;
const linked = layout.add(
  share([photo.width, caption.width]),
  equal(caption.left, photo.right.plus(24)),
);
if (!linked.ok) throw new Error(linked.message);

layout.edit(photo.width, 180);
console.log(layout.values.caption.width);                     // 180
console.log(layout.value(caption.left.minus(photo.right)));   // 24
```

- `edit(object, patch)` takes a partial rectangle with `x`, `y`, `width` and `height`.
  `edit(expression, number)` also accepts a derived coordinate:
  `layout.edit(layout.refs.photo.right, 200)` asks for the right edge to be at 200, and with
  no other rules it moves `photo` and keeps its size.
- `resize(bounds)`, `addObject(name, rect)` and `deleteObject(target)` change the canvas
  and membership. Use `createLayout<string>(...)` when membership changes, and re-read
  `layout.refs` afterwards. Deleting an object removes every rule that references it;
  undo restores them.
- `inset` is the minimum distance from every object to the container edge (default 16);
  `minSize` is the minimum width and height (default 48).
- Render by reading `layout.values` into absolutely positioned elements, SVG or Canvas.

## Point, Size and Rect

Three structural types describe geometry. Each defaults to numbers, and `T` changes what
the fields hold (references use `Rect<Expression>`).

| Type | Fields | Where it appears |
| --- | --- | --- |
| `Point<T = number>` | `x`, `y` | Diagram route points; the position half of a `Rect` |
| `Size<T = number>` | `width`, `height` | `createLayout({ bounds })`; `Partial<Size>` for `resize` |
| `Rect<T = number>` | `x`, `y`, `width`, `height` | `objects`, `addObject`, `layout.values`; `Partial<Rect>` for `edit` |

## Coordinate convention

The types are structural only and carry no units, origin or space. For layouts there is
one rule: numbers are unit-less solver coordinates in a plane whose origin is the
container's top-left corner, **x grows right and y grows down**, and a `Rect`'s `x` and
`y` name its top-left corner. `top` is the smaller `y`; `bottom` the larger. Layouts do
not flip for right-to-left writing.

Converting anything else is the caller's job, before and after solving: a centered Y-up
scene, a right-to-left stage, a world, camera or viewport space, another anchor, CSS
lengths such as `'12px'` (numbers only; strings, `NaN` and `null` are rejected).

The names match window-algebra's `Point`, `Size` and `Rect`, so numeric rectangles can
pass between the libraries. Window-algebra also has logical edges, insets and several
spaces; Constrain leaves those conversions to the caller. Constrain does not import it.

## Color palettes

`createPalette({ colors })` relates OKLCH channels (`lightness`, `chroma`, `hue`, and
`alpha`, default 1) with the same rules and lifecycle. `palette.color(name)` or
`palette.refs.name` give channel references, and `palette.css(name)` serializes a color.

```js
import { createPalette, share } from '@johnhenry/constrain';
import { complementary } from '@johnhenry/constrain/recipes';

const palette = createPalette({ colors: {
  brand:  { lightness: .65, chroma: .08, hue: 30 },
  accent: { lightness: .65, chroma: .08, hue: 210 },
}});
const { brand, accent } = palette.refs;
palette.add(complementary(accent, brand), share([brand.chroma, accent.chroma]));
const result = palette.edit(brand, { hue: 70, chroma: .06 });
if (result.ok) console.log(palette.css(accent)); // OKLCH with a 250 degree hue
```

Hue stays an unwrapped number until CSS serialization, where it wraps into [0, 360).
The default `gamut: 'srgb'` validates the candidate after solving: an out-of-gamut edit
returns `{ ok: false, reason: 'domain' }` and changes nothing (`reason` is `'domain'`, with `category: 'conflict'`), but the solver does not
search for another in-gamut solution. There is no contrast solver. `gamut: 'css'` allows
out-of-sRGB output and leaves display mapping to the browser.

## Nested numeric models

The same scalar model fits timelines, budgets and envelopes. References mirror the shape
of `values`, and `model.edit('outro.start', 8)` accepts paths.

```js
import { constrain, equal, atLeast } from '@johnhenry/constrain';

const timeline = constrain({ intro: { duration: 5 }, outro: { start: 5, duration: 7 } });
const { intro, outro } = timeline.refs;
timeline.add(
  equal(intro.duration, outro.start),
  equal(outro.start.plus(outro.duration), 12),
  atLeast(intro.duration, 1),
  atLeast(outro.duration, 1),
);
timeline.edit('outro.start', 8);
console.log(timeline.values.outro.duration); // 4
```
