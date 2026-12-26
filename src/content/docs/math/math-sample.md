---
title: '@johnhenry/math-sample'
description: DOM-free function sampling for plots — adaptive curves with NaN gaps, viewport and ticks, SVG paths, implicit curves, 3D meshes, complex rasters, ODEs and series.
sidebar:
  order: 3
---

```bash
npm install @johnhenry/math-sample
```

Give it a `(x) => number`, or an expression, and a viewport; it returns typed arrays with poles and jumps already turned into gaps, plus the viewport maths, tick values and SVG path output a plot needs. It has no dependencies and no DOM use, so it runs unchanged in a Web Worker. It needs Node.js 26 or later, and is ESM only.

The `./expr` entry compiles an expression with [`@johnhenry/math`](/math/math/), an optional peer dependency that you install yourself.

## A plot as an SVG path

```js
import { sampleAdaptive, samplesToSvgPath, niceTicks, findRoots } from '@johnhenry/math-sample';
import { compileExpression } from '@johnhenry/math-sample/expr'; // needs @johnhenry/math

const f = compileExpression('a*sin(x)', { params: { a: 2 } });
const view = { xMin: -10, xMax: 10, yMin: -6, yMax: 6 };

const s = sampleAdaptive(f, { min: view.xMin, max: view.xMax }, 400, {
  visibleYRange: { min: view.yMin, max: view.yMax },
});
s.x; // Float64Array
s.y; // Float64Array, NaN marks a gap
samplesToSvgPath(s, view, 600, 300); // 'M0.00 122.80 L1.50 124.94 …'

niceTicks(0, 1); // [ 0, 0.2, 0.4, 0.6, 0.8, 1 ]
findRoots(Math.cos, { min: 0, max: 5 }); // [ 1.5707963267948966, 4.71238898038469 ]
```

A row with `y = NaN` is a gap: do not draw between its neighbours. `runsOf(samples)` gives the row ranges to draw as separate polylines.

## What else it samples

| Group | Functions |
|---|---|
| Curves | `sampleUniform`, `sampleAdaptive`, `runsOf`, `findDiscontinuities`, `findCrossings`, `findRoots`, `findIntersections`, `toPoints` |
| Viewport | `toScreenX`/`toScreenY`, `toDataX`/`toDataY`, `panViewport`, `zoomViewport`, `fitViewport`, `backingStoreSize` |
| Ticks and SVG | `niceTicks`, `tickStep`, `formatTick`, `samplesToSvgPath`, `axesToSvg`, `svgDocument` |
| Implicit and fields | `sampleImplicit`, `sampleImplicitRobust` (in `/expr`), `sampleContours`, `joinSegments`, `sampleGradient`, `sampleSlopeField`, `samplePhasePortrait` |
| 3D | `sampleSurface`, `sampleSurfaceAdaptive`, `sampleParametricSurface`, `sampleSpaceCurve`, `sampleVectorField3` |
| Complex | `sampleComplexRaster`, `conformalGrid`, `findZerosAndPoles` |
| ODEs and series | `integrateRk4`, `integrateAdaptive`, `sampleSolutionCurve`, `sampleTaylorPartialSums`, `sampleSeriesPartialSums`, `fourierCoefficients` |

Samplers accept an `AbortSignal` or an `isCancelled` function for stale work. The grid and field samplers also accept a budget (`maxCells`, `maxMillis`) and return what they have, with `progress.complete` set to `false`, when it runs out.

Curves and fields come back as `Float64Array`. Meshes, 3D vector fields and complex rasters are `Float32Array`, ready for a GPU buffer.

## More detail where it is needed

```js
import { sampleImplicit, joinSegments, sampleSurfaceAdaptive } from '@johnhenry/math-sample';
import { sampleImplicitRobust } from '@johnhenry/math-sample/expr'; // needs @johnhenry/math

const d = { min: -2, max: 2 };

// The grid gives loose segments. Join them into polylines
const circle = sampleImplicit((x, y) => x * x + y * y - 1, d, d);
joinSegments(circle.segments).polylineCount; // 1

// Small triangles where the surface bends, large ones where it is flat
const mesh = sampleSurfaceAdaptive((x, y) => Math.exp(-4 * (x * x + y * y)), d, d);
mesh.indices; // Uint32Array

// Finds what a grid steps over, such as this single point
const point = sampleImplicitRobust('x^2 + y^2', d, d);
point.dots.x; // Float64Array [ 0 ], the point (0, 0) with point.dots.y
```

- `sampleSpaceCurve` takes `adaptive: true` to add samples where the curve bends.
- `sampleSurface` takes `gradient`, and `sampleParametricSurface` takes `normal`, for exact normals. Without them, normals are finite differences.
- `sampleImplicitRobust` works from an expression, not from a JavaScript function. It needs `@johnhenry/math` 0.5 or later; npm also accepts older versions, with which it throws an error that names the version it needs. A dot means "a zero could not be ruled out here"; raise `depth` to tell a zero from a near miss.

## Limits

- Implicit multiplication is opt-in: write `2*x`, or pass `{ implicitMultiplication: true }`.
- `findRoots` looks for sign changes, so it misses double and tangent roots.
- `sampleImplicit` is a plain grid; features narrower than a cell can be missed. Use `sampleImplicitRobust` for an expression.
- Jump detection is a heuristic. A function that oscillates faster than the grid resolves can read as a jump; raise the resolution or set `jumpFraction: Infinity`.

The full option reference is the [package README](https://github.com/johnhenry/math/tree/main/packages/math-sample#readme).
