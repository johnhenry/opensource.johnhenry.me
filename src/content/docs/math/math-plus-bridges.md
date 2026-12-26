---
title: 'math-plus: units, special functions and bridges'
description: The unit, special, adapter-math and adapter-onnx packages — dimension-checked quantities, the canonical erf, and the bridges to @johnhenry/math and ONNX Runtime.
planet: tensor
sidebar:
  order: 8
---

Four small packages at the edges of the family. All need Node.js 24 or later.

```bash
npm install @johnhenry/math-plus-unit @johnhenry/math-plus-special
npm install @johnhenry/math-plus-adapter-math @johnhenry/math-plus-adapter-onnx
```

## unit: quantities with dimensions

```js
import { Unit } from '@johnhenry/math-plus-unit';

Unit.of(55, 'cm').to('m').value; // 0.55
Unit.of(1, 'm').add(Unit.of(50, 'cm')).toString(); // '1.5 m'
Unit.of(100, 'm').div(Unit.of(10, 's')).to('m/s').value; // 10

Unit.of(1, 'm').to('kg'); // throws DimensionMismatchError
```

Results of `add` and `sub` are in the left operand's unit. Unknown symbols throw `UnknownUnitError` and malformed expressions throw `UnitParseError`.

- **Temperatures are affine.** `degC` and `degF` convert correctly point to point (`Unit.of(0, 'degC').to('degF')` is 32), but they cannot appear inside a composite unit: `Unit.of(1, 'degC/s')` throws `UnitParseError`. Use `K` for rates.
- **`pow` needs a simple symbol.** `Unit.of(5, 'm').pow(2)` works; raising a quantity whose symbol is already composite (such as `m/s`) throws.
- `kg` is its own entry in the table, so there is no double prefix: write `Mg`, not `kkg`.
- Units are scalar values for API edges. They never go into tensor storage.

## special: the one erf

```js
import { erf, gelu } from '@johnhenry/math-plus-special';

erf(0.5); // 0.5204998778130465
gelu(1.2, 'tanh'); // 1.0617027691378649
```

It exports `erf`, `erfc`, `gelu` and `geluDerivative`, with no dependencies. tensor-core re-exports them, and the other packages that need an `erf` use this one. `@johnhenry/math` has its own `SpecialFunctions.erf`, which this package does not replace.

## adapter-math: math values and Symbolic on tensors

```js
import { fromMatrix, fromVector, toMatrix, compileExpr, linalg } from '@johnhenry/math-plus-adapter-math';
import { Symbolic } from '@johnhenry/math';
import { Tensor } from '@johnhenry/math-plus-tensor-core';

toMatrix(fromMatrix([[1, 2, 3], [4, 5, 6]]).transpose()); // [[1,4],[2,5],[3,6]]

// Compile a CAS expression to run over tensor batches, with gradients
const compiled = compileExpr(Symbolic.parse('sin(x) * y + sqrt(x^2 + 1)'), { variables: ['x', 'y'] });
compiled.forward(Tensor.from([0.1, 1.7]), Tensor.from([1.0, 0.3]));
compiled.forwardWithGrad(Tensor.from([0.3]), Tensor.from([1])).localGrads;

// Tensor-native linear algebra takes Tensors, not arrays
const a = fromMatrix([[2, 1], [1, 3]], { dtype: 'f64' });
linalg.solve(a, fromVector([1, 2], { dtype: 'f64' })); // Tensor [0.2, 0.6]
linalg.det(a); // 5
```

`compileFrameExpr(expr)` compiles the same kind of expression to a `frame-arrow` column expression. The package also has decompositions (`qr`, `cholesky`, `eigSymmetric`, `eigGeneral`, `svd`), statistics, FFT over `Float64Array` pairs, and graph-to-CSR conversion.

- Conversion defaults to `f32`. Pass `{ dtype: 'f64' }` when precision matters.
- Without `variables`, `compileExpr` takes the free variables in alphabetical order.
- **On Node.js 24, npm warns** (`EBADENGINE`) that `@johnhenry/math` asks for Node.js 26. The package works there. With npm's `engine-strict`, or Yarn 1, the install stops: use Node.js 26. Before 0.2.0, npm installed math 0.0.1 on Node.js 24 without a warning, and `solve` and `inv` returned numbers for a singular matrix. An old lockfile keeps that copy until you update.
- `linalg.solve` and `linalg.inv` throw a `SingularMatrixError` for a singular matrix (since 0.1.0). `linalg.leastSquares(a, b)` still gives an answer.
- `rank`, `pseudoInverse` and `conditionNumber` do not depend on the scale of the matrix. For a nearly singular one, the rank can be full and the pseudo-inverse can have very large entries.
- **Use one copy of `@johnhenry/math`.** The package accepts math 0.5 and 0.6, so a project on either shares its copy. With another version, npm installs a second one: `instanceof` is then false across the two, and expressions are parsed with your copy but compiled by code written for the other.

## adapter-onnx: run an ONNX model on math-plus tensors

```js
import { load } from '@johnhenry/math-plus-adapter-onnx';
import { Tensor } from '@johnhenry/math-plus-tensor-core';

// a file path, a URL, or the model bytes
const model = await load('model.onnx');
model.inputNames; // for a model that adds two inputs: ['a', 'b']

const outputs = await model.run({
  a: Tensor.from([1, 2, 3], { dtype: 'f32' }),
  b: Tensor.from([10, 20, 30], { dtype: 'f32' }),
});
await model.release();
```

The package only converts tensors; inference is ONNX Runtime Web, and `load`'s second argument is passed to it as `SessionOptions` (execution providers and so on). `bf16` inputs throw `UnsupportedDTypeError`, and `f16` values are raw bits on both sides.
