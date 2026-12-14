---
title: "Getting started"
description: "Create a numeric constrain model, relate fields with equal(), and edit from either side."
sidebar:
  order: 1
---

```sh
npm i @johnhenry/constrain
```

## A numeric model

`constrain(values, options?)` creates a model from a plain object of numbers (nested
objects are allowed). `model.refs` mirrors the shape of the values with owned expressions.
`model.add(rule)` installs a relationship and `model.edit(target, number)` asks for a new
value; the model solves and returns a result.

```js
import { constrain, equal } from '@johnhenry/constrain';

const model = constrain({ width: 100, height: 50 });
const { width, height } = model.refs;
model.add(equal(width, height.times(2)));
model.edit(height, 80);
console.log(model.values); // { width: 160, height: 80 }
```

Pass settings as a second argument, for example
`constrain({ volume: 50 }, { bounds: { volume: { min: 0, max: 100 } } })`. The equivalent
`createModel({ values, bounds, solver })` also exists. `constrain.from(snapshot)` restores
a saved model.

## Let either field lead

```js
import { constrain, equal, atMost } from '@johnhenry/constrain';

const model = constrain({ celsius: 20, fahrenheit: 68 });
const { celsius, fahrenheit } = model.refs;
model.add(equal(fahrenheit, celsius.times(9).dividedBy(5).plus(32)));
const stop = model.subscribe(console.log);
model.edit(fahrenheit, 212); // { celsius: 100, fahrenheit: 212 }
model.edit(celsius, 0);      // { celsius: 0, fahrenheit: 32 }
stop();

model.add(atMost(celsius, 100, { name: 'Dial maximum' }));
model.edit(celsius, 120);
console.log(model.explain(celsius));
// { requested: 120, accepted: 100, limitedBy: ['Dial maximum'] }
```

## Expressions

A reference is a symbolic input; `model.value(expression)` reads its current number.
Expressions are built with methods, never with JavaScript operators:

| Write | Meaning |
| --- | --- |
| `start.plus(duration)` | End time |
| `end.minus(start)` | Duration |
| `width.times(2)` | Double the width |
| `width.dividedBy(2)` | Half the width |
| `x.negated()` | Reverse the sign |

`plus` and `minus` take numbers or expressions. In the default affine model `times` and
`dividedBy` take numeric constants (a zero divisor throws); for variable factors choose
the [nonlinear adapter](/constrain/solvers/#local-nonlinear-adapter). Free functions such
as `sum`, `average`, `weightedSum`, `weightedAverage`, `lerp` and `product` build
expressions from collections.

## Results, not exceptions

`edit`, `add` and the other mutations return `{ ok: true, values }` or
`{ ok: false, reason, message, values }`. A rejected change leaves the accepted state
untouched. Always read the accepted values: a strong edit can land short of its target
when a required rule is in the way.

```js
const result = model.edit(celsius, 120);
if (!result.ok) console.warn(result.reason, result.message);
```

**Version note.** In the published `0.1.0`, `reason` is one of `'invalid'`, `'conflict'`, and for scalar models `'domain'` or `'unresolved'`. On `main` (available from 0.2.0, unreleased) `reason` is the fine-grained code (`invalid-input`, `unknown-target`, `infeasible`, `domain`, ...), a coarse `category` (`invalid`, `missing`, `conflict`, `failed`) is added, and every result carries `outcome` and `edits`. See [Migrating from 0.1.0 to 0.2.0](/constrain/migrating-to-0-2-0/).

Malformed constructors and rule descriptors throw instead; see
[Models and lifecycle](/constrain/models-and-lifecycle/) for undo, transactions and
persistence.
