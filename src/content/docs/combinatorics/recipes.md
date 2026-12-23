---
title: "Recipes"
description: "Pick a combinatorics function by question, then use it for test matrices, constraint search, paging through results by index and random sampling."
sidebar:
  order: 1
---

Every function here is in the [guide](/combinatorics/guide/), which has the
rules they share.

## Which function

| You want | Function |
| --- | --- |
| One value from each of several lists | `product(a, b, c)` |
| The same, where some inputs are infinite | `diagonalProduct(a, b)` |
| The same, where a later list depends on earlier picks | `dependentProduct(a, (x) => ...)` |
| `n` picks from one list, order matters, repeats allowed | `cartesianPower(list, n)` |
| `r` picks, order matters, no repeats | `permutations(list, r)` |
| `r` picks, order ignored, no repeats | `combinations(list, r)` |
| `r` picks, order ignored, repeats allowed | `combinationsWithReplacement(list, r)` |
| Every subset | `powerSet(list)` |
| Equal values treated as one | `distinctPermutations(list, r)`, `distinctCombinations(list, r)` |

## A test matrix

```js
import { product, productCount } from "@johnhenry/combinatorics";

const os = ["linux", "mac", "windows"];
const node = [24, 26];
const db = ["sqlite", "postgres"];

productCount(os.length, node.length, db.length); // 12n

for (const [o, n, d] of product(os, node, db)) {
  // one test run per combination
}
```

## A matrix with rules

`dependentProduct` builds each dimension from the values already chosen, so
combinations that make no sense are never generated.

```js
import { dependentProduct } from "@johnhenry/combinatorics";

const os = ["linux", "mac", "windows"];
const databases = (o) => (o === "windows" ? ["sqlite"] : ["sqlite", "postgres"]);

[...dependentProduct(os, databases)];
// [["linux","sqlite"],["linux","postgres"],["mac","sqlite"],
//  ["mac","postgres"],["windows","sqlite"]]
```

## Constraint search

A step that returns an empty list cuts that whole branch. Here each step
places one queen on the next row of a 4x4 board, offering only the safe
columns.

```js
import { dependentProduct } from "@johnhenry/combinatorics";

const columns = [0, 1, 2, 3];
const safe = (...queens) =>
  columns.filter((c) =>
    queens.every((q, r) => q !== c && Math.abs(q - c) !== queens.length - r));

[...dependentProduct(columns, safe, safe, safe)];
// [[1,3,0,2],[2,0,3,1]]
```

## Paging and resuming

The `nth*` functions return the item at a position without producing the ones
before it, so a long job can store one number and carry on from there.

```js
import { nthPermutation, permutationsCount } from "@johnhenry/combinatorics";

const items = ["a", "b", "c", "d"];
const total = permutationsCount(items.length); // 24n

function page(start, size) {
  const rows = [];
  for (let i = start; i < start + BigInt(size) && i < total; i++) {
    rows.push(nthPermutation(items, i).join(""));
  }
  return rows;
}

page(0n, 5);  // ["abcd","abdc","acbd","acdb","adbc"]
page(20n, 5); // ["dbac","dbca","dcab","dcba"]
```

## A random item

Draw an index below the count and ask for that item. `Math.random()` covers
counts up to `Number.MAX_SAFE_INTEGER`; above that you need your own random
`bigint`.

```js
import { combinationsCount, nthCombination } from "@johnhenry/combinatorics";

const deck = Array.from({ length: 52 }, (_, i) => i);
const count = combinationsCount(52, 5); // 2598960n
const index = BigInt(Math.floor(Math.random() * Number(count)));

nthCombination(deck, index, 5); // five card numbers
```
