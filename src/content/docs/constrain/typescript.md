---
title: "TypeScript"
description: "Inferred paths, rules, handles and results, and typed worker outcomes."
sidebar:
  order: 6
---

Every public import (`@johnhenry/constrain`, `/model`, `/recipes`, `/nonlinear`,
`/extensions`, `/extensions/geometry`, `/extensions/diagram`, `/extensions/physics`) ships
ESM declarations. Use TypeScript 5.4 or newer for `NoInfer`. The repository tests strict
mode with NodeNext resolution. No separate types package is needed.

## Infer names and paths

```ts
import { constrain, type NumericPath } from '@johnhenry/constrain';

const model = constrain({ clip: { start: 0, duration: 5 } }, {
  bounds: { 'clip.duration': { min: 1 } },
});
type Path = NumericPath<typeof model.values>;
const duration: Path = 'clip.duration';
const result = model.edit(model.variable(duration), 8);
if (result.ok) console.log(result.values.clip.duration);
else console.warn(result.reason, result.message);
```

`NumericPath` is the union of editable leaf paths (`'clip.start' | 'clip.duration'`); the
object branch `'clip'` is not one. The same check covers bounds, subscriptions, inspection,
gestures and `variables([...])`.

## Rules, results and handles

| Type | Where you get it | Use |
| --- | --- | --- |
| `Rule` / `RuleGroup` | `equal`, `share`, a recipe, `prefer` | Pass the original descriptor to `add` or `replace` |
| `Handle` | A successful `add` or `replace` | Enable, disable, replace or remove the group |
| `StoredRule` | `model.rules`, `model.snapshot.rules` | Read the stored id, operands and strength |
| `InspectedRule` | `model.inspect(target).constraints` | Check activity and residual |
| `Result` / `ScalarResult` | Any mutation | Discriminated on `ok`. In the published `0.1.0`, `reason` is `'invalid'`, `'conflict'`, and for scalars `'domain'` or `'unresolved'`. On `main` (0.2.0, unreleased) `reason` is the fine-grained code, `category` is `'invalid' \| 'missing' \| 'conflict' \| 'failed'`, and results carry `outcome` and `edits` |

`Rule` and `NonlinearSolver` carry private brands, so a copied or serialized rule is not a
`Rule`: serialize the model's snapshot instead. Use `satisfies Record<string, Rect>` to
keep literal object names, and `createLayout<string>(...)` for dynamic membership.

```ts
import { createLayout, type Rect, type Rule } from '@johnhenry/constrain';
import { equalWidth } from '@johnhenry/constrain/recipes';

const objects = {
  photo:   { x: 20, y: 20,  width: 160, height: 90 },
  caption: { x: 20, y: 130, width: 160, height: 50 },
} satisfies Record<string, Rect>;
const layout = createLayout({ bounds: { width: 500, height: 300 }, objects });
const { photo, caption } = layout.refs;
const rule: Rule = equalWidth([photo, caption]);
const added = layout.add(rule);
if (added.ok) layout.remove(added.handle);
```

## Nonlinear and runner types

With `solver: nonlinear()` the model's references are typed `NonlinearExpression`, which
exposes the extra methods. Keep `solver` required in reusable settings so inference can
see it, and pass an affine `product` as an inline tuple so TypeScript can count factors.

```ts
import type { RunOptions } from '@johnhenry/constrain/extensions';
import { createDiagramRunner, type DiagramModel } from '@johnhenry/constrain/extensions/diagram';

const graph: DiagramModel = { nodes: [{ id: 'input', width: 80, height: 40 }], edges: [] };
const options: RunOptions = { revision: 1, timeoutMs: 5000 };
const runner = createDiagramRunner();
try {
  const result = await runner.run(graph, options);
  if (result.status === 'feasible' && result.graph) console.log(result.graph.children);
} finally { runner.dispose(); }
```

`Status` is `'optimal' | 'feasible' | 'infeasible' | 'unknown' | 'invalid-model' |
'simulated' | 'cancelled' | 'error'`. Types cannot guarantee convergence, nonzero
divisors or that references belong to one model, so JSON and untrusted input still need
runtime validation. The [API reference](https://johnhenry.github.io/constrain/api.html)
shows every overload.
