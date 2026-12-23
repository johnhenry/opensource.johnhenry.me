---
title: "Tuning"
description: "Choosing numberOfHashFunctions, bucketSize and shingles: candidate probability, the threshold, and estimate error."
sidebar:
  order: 3
---

## Bands and the threshold

With `n = numberOfHashFunctions` and `r = bucketSize`, a signature has
`b = floor(n / r)` bands. Two documents with Jaccard similarity `s` become
candidates with probability

```text
1 - (1 - s^r)^b
```

That is an S-shaped curve. It rises around the threshold `t = (1 / b)^(1 / r)`:
pairs well above `t` are nearly always found, pairs well below it rarely.

| `n` | `r` | `b` | threshold | found at `s = 0.5` | found at `s = 0.8` |
| --- | --- | --- | --- | --- | --- |
| 120 | 2 | 60 | 0.13 | 1.00 | 1.00 |
| 120 | 4 (default) | 30 | 0.43 | 0.86 | 1.00 |
| 120 | 6 | 20 | 0.61 | 0.27 | 1.00 |
| 120 | 8 | 15 | 0.71 | 0.06 | 0.94 |

Lower `bucketSize` for recall, raise it for precision, then use `rerank: true`
and `minSimilarity` to cut the false positives exactly. `bucketSize` can change
per query without re-indexing:

```javascript
await hashish.query({ id: 1, bucketSize: 2 });
```

Pick an `r` that divides `n`. Otherwise the last `n % r` positions are in no
band and are not used.

## Signature length

`numberOfHashFunctions` sets how precise the estimate is. The standard error of
`estimateSimilarity` is about `sqrt(s * (1 - s) / n)`: at `s = 0.5`, about 0.065
for 60 functions, 0.046 for the default 120 and 0.032 for 250. Indexing time
and storage grow in proportion to `n`, and changing it means re-indexing.

## Shingles

| Setting | Behaviour |
| --- | --- |
| `shingleUnit: 'char'` (default), `shingleSize: 5` | tolerates typos and small edits; good for short text |
| `shingleUnit: 'word'`, `shingleSize: 2` or `3` | compares phrasing; good for longer documents |

A larger `shingleSize` makes unrelated texts look less alike, and makes one
changed word cost more. Changing either setting means re-indexing.

[Hashish Lab](/orrery/#/hashish) draws the curve for its current settings.
