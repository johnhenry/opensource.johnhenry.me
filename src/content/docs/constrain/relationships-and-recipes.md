---
title: "Relationships and recipes"
description: "The rule vocabulary, preference strengths, prefer(), and the optional recipes entry point."
sidebar:
  order: 3
---

A rule such as `equal(a, b)` relates expressions once it is added to a model. Required
rules must hold. Soft preferences have `strong`, `medium` and `weak` strengths (default
`weak` for `prefer`). Every rule helper accepts a final `{ name, strength, weight }`
options object.

## Rule vocabulary

| Intent | Call |
| --- | --- |
| Exact relation | `equal(a, b)` |
| Bounds | `atLeast(x, lo)`, `atMost(x, hi)`, `between(x, lo, hi)`, `within(a, b, tolerance)` |
| Equality across a collection | `share([a, b, c])` |
| Divide a budget | `distribute([a, b], { total, min, max, ratio })` |
| Order and spacing | `ordered(markers, { gap })`, `spaced(markers, gap)`, `evenlySpaced(markers)` |
| Fixed sum / ratios | `total(parts, 100)`, `proportional([width, height], [16, 9])` |
| Reflection | `mirror(left, right, center)` |
| Expressions from collections | `sum`, `average`, `weightedSum`, `weightedAverage`, `lerp`, `select(items, 'style.opacity')` |
| Soften rules | `prefer(rule, ..., { strength: 'medium' })` |

Helpers that take a collection take an array; helpers where each argument has a role take
separate arguments; options go last. `model.add(a, b)` and `model.replace(handle, a, b)`
accept rules and nested rule groups, flatten them, and solve them as one atomic mutation
with one handle and one undo step.

```js
import { constrain, equal, ordered, evenlySpaced, prefer, between } from '@johnhenry/constrain';

const track = constrain({ start: 0, cue: 15, end: 30 });
const markers = track.variables(['start', 'cue', 'end']);
const { start, end } = track.refs;
const rules = track.add(
  equal(start, 0),
  between(end, 10, 120),
  ordered(markers, { gap: 2 }),
  prefer(evenlySpaced(markers), { name: 'Center cue' })
);
if (!rules.ok) throw new Error(rules.message);
track.transaction(m => m.edit(end, 60), { name: 'Extend track' });
console.log(track.values); // { start: 0, cue: 30, end: 60 }
```

`prefer(a)` returns one rule; an array or several rules return a flat array. A required
contradiction makes `add` return `{ ok: false, reason: 'conflict' }` in the published `0.1.0`
(`{ ok: false, reason: 'infeasible', category: 'conflict' }` on `main`, available from 0.2.0,
unreleased), and the application decides how to recover.

## Recipes

`@johnhenry/constrain/recipes` holds optional conveniences. Each returns ordinary rule
descriptors, never solves or mutates, and takes `layout.object(...)` references (or
`layout.refs`), not raw rectangles.

| Recipe | Meaning |
| --- | --- |
| `equalWidth(items)`, `equalHeight(items)` | Share the dimension |
| `alignLeft`, `alignRight`, `alignTop`, `alignBottom` | Share the named edge |
| `alignCenterX`, `alignCenterY` | Share one center coordinate |
| `rightOf(item, anchor, { gap })`, `leftOf` | `item.left = anchor.right + gap`, and mirrored |
| `below(item, anchor, { gap })`, `above` | `item.top = anchor.bottom + gap`, and mirrored |
| `equalSize(items)` | Two rules: share width and height |
| `centerOn(item, anchor)` | Two rules: share centerX and centerY |
| `complementary(accent, base)` | `accent.hue = base.hue + 180` for a palette |

```js
import { createLayout } from '@johnhenry/constrain';
import { equalWidth, rightOf, centerOn } from '@johnhenry/constrain/recipes';

const layout = createLayout({ bounds: { width: 760, height: 420 }, objects: {
  photo:   { x: 32,  y: 60, width: 140, height: 90 },
  caption: { x: 196, y: 60, width: 100, height: 80 },
}});
const { photo, caption } = layout.refs;
const group = layout.add(equalWidth([photo, caption]), rightOf(caption, photo, { gap: 24 }));
if (group.ok) layout.replace(group.handle, centerOn(photo, caption));
```

Multi-rule recipes are passed directly to `add` and `replace`, with no spread. The
relations are bidirectional, so either object can move, and placement recipes do not
constrain the other axis. Write your own recipes the same way: a function that returns
rules built from the primitives.
