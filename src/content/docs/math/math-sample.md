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
| Implicit and fields | `sampleImplicit`, `sampleContours`, `sampleGradient`, `sampleSlopeField`, `samplePhasePortrait` |
| 3D | `sampleSurface`, `sampleParametricSurface`, `sampleSpaceCurve`, `sampleVectorField3` |
| Complex | `sampleComplexRaster`, `conformalGrid`, `findZerosAndPoles` |
| ODEs and series | `integrateRk4`, `integrateAdaptive`, `sampleSolutionCurve`, `sampleTaylorPartialSums`, `sampleSeriesPartialSums`, `fourierCoefficients` |

Samplers accept an `AbortSignal` or an `isCancelled` function for stale work. The grid and field samplers also accept a budget (`maxCells`, `maxMillis`) and return what they have, with `progress.complete` set to `false`, when it runs out.

## Limits

- Implicit multiplication is opt-in: write `2*x`, or pass `{ implicitMultiplication: true }`.
- `findRoots` looks for sign changes, so it misses double and tangent roots.
- `sampleImplicit` is a plain grid; features narrower than a cell can be missed.
- Jump detection is a heuristic. A function that oscillates faster than the grid resolves can read as a jump; raise the resolution or set `jumpFraction: Infinity`.

The full option reference is the [package README](https://github.com/johnhenry/math/tree/main/packages/math-sample#readme).
