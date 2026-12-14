---
title: "Solvers and extensions"
description: "The local nonlinear adapter and the worker runners for packing, diagram routing, quadratic fitting, nonlinear geometry and physics."
sidebar:
  order: 5
---

| Need | Start with | What you get |
| --- | --- | --- |
| Keep editable quantities in sync | `constrain(values)` | Synchronous edits, accepted values, history |
| Keep rectangles or colors related | `createLayout` or `createPalette` | Affine rules plus domain checks |
| Edit both operands of a product or ratio | `constrain(values, { solver: nonlinear() })` | Local, iterative scalar edits |
| Choose placements or route a graph | Packing or diagram runner | One asynchronous arrangement |
| Minimize weighted squared errors | Quadratic runner | Numerical solution under linear constraints |
| Fit points to lengths and angles | Geometry runner, `kind: 'nonlinear'` | Bounded local fit |
| Simulate contacts over time | Physics runner | Final snapshot and optional recording |

A model stays alive and keeps relationships and history. A runner answers one request: it
accepts a structured model, starts a worker, resolves a promise, and keeps nothing.

## Local nonlinear adapter

`nonlinear()` from `@johnhenry/constrain/nonlinear` is a synchronous scalar solver for
small models. Pass it at construction, and again when restoring.

```js
import { constrain, equal, product, proportional } from '@johnhenry/constrain';
import { nonlinear } from '@johnhenry/constrain/nonlinear';

const rectangle = constrain({ width: 12, height: 6, area: 72 }, { solver: nonlinear() });
const { width, height, area } = rectangle.refs;
rectangle.add(equal(area, product([width, height])), proportional([width, height], [2, 1]));
const result = rectangle.edit(area, 200);
if (result.ok) console.log(result.values); // width 20, height 10, area 200
else console.warn(result.reason, result.message);

const restored = constrain.from(rectangle.snapshot, { solver: nonlinear() });
```

It adds `x.times(y)`, `x.dividedBy(y)`, `x.squared()`, `x.sqrt()`, `x.abs()`, `min(values)`,
`max(values)`, `clamp(x, lo, hi)` and `hypot(values)`. It linearizes at the current point
and repeats up to 40 steps, so starting values pick the branch (`y = x.squared()` edited to
9 can give 3 or -3), an accepted edit can fall short, and `domain` or `unresolved` failures
do not prove infeasibility. A failed search keeps the previous state. Limits: 32 variables,
256 nodes per expression, 32 operation levels. Layouts and palettes stay affine.

## Worker runners

Runners live under `@johnhenry/constrain/extensions`. Each `create*Runner()` returns a
runner with `run(model, { revision, signal, timeoutMs })` and `dispose()` (also
`[Symbol.dispose]`). Outcomes carry `status`, `revision`, `elapsedMs` and an optional
`message`. Check the status, and validate returned data against the request, before
rendering. They need a worker-aware bundler; `/extensions/diagram` needs the optional
`elkjs` and `/extensions/physics` the optional `@dimforge/rapier2d-compat`. The core
imports never load those engines.

| Problem | Import | Model |
| --- | --- | --- |
| Rectangle packing | `createGeometryRunner` from `/extensions/geometry` | `kind: 'packing'` |
| Quadratic preferences | `createGeometryRunner` from `/extensions/geometry` | `kind: 'quadratic'` |
| Nonlinear geometry | `createGeometryRunner` from `/extensions/geometry` | `kind: 'nonlinear'` |
| Diagram routing | `createDiagramRunner` from `/extensions/diagram` | `DiagramModel` |
| Rigid-body physics | `createPhysicsRunner` from `/extensions/physics` | `PhysicsModel` |

```js
import { createGeometryRunner } from '@johnhenry/constrain/extensions/geometry';

const runner = createGeometryRunner();
try {
  const result = await runner.run({
    kind: 'packing', width: 100, height: 50, gap: 4, budget: 1000,
    items: [{ id: 'a', width: 40, height: 40 }, { id: 'b', width: 50, height: 40 }],
  });
  if (result.status === 'feasible') console.table(result.placements);
  else console.warn(result.status, result.message);
} finally { runner.dispose(); }
```

- **Packing** places up to 20 rectangles with a minimum gap and no rotation. An exhausted
  `budget` is `unknown`, not proof that nothing fits.
- **Diagram** lays out 1 to 200 nodes with ELK's layered algorithm (`direction` is `RIGHT`,
  `LEFT`, `UP` or `DOWN`) and returns `graph` with node boxes and edge sections.
- **Quadratic** minimizes the weighted squared error of `targets` subject to linear
  `constraints` (`equality: true` for equalities, otherwise dot product at most `bound`)
  and returns `values`, `objective` and `maxViolation`.
- **Nonlinear geometry** fits up to 32 points to `distances` and signed `angles` and
  returns `points` and `maxResidual`. A bad seed gives `unknown`.
- **Physics** simulates up to 100 rigid rectangles with Rapier for up to 3,600 fixed steps;
  `record: true` adds `frames`.

Use a runner for one-shot arrangement and a model for ongoing edits. For example, pack to
choose neighbors, then keep those neighbors aligned with a layout while the user drags.
The full input limits and result fields are in the repository's
[specialized solvers guide](https://github.com/johnhenry/constrain/blob/main/docs/specialized-solvers.md),
and the [solver lab](https://johnhenry.github.io/constrain/extensions.html) runs all five.
