---
title: "API"
description: "Every export of @johnhenry/semantic-chunker 0.0.3: chunkers, options, detection functions, adapters, types and errors."
sidebar:
  order: 3
---

## Entry points

| Import | Exports |
| --- | --- |
| `@johnhenry/semantic-chunker` | `semantic` (also the default), `sentence`, `full`, `dropoffMethods`, and the types |
| `@johnhenry/semantic-chunker/embed/xenova` | `xenova`, `embed` (also the default) |
| `@johnhenry/semantic-chunker/embed/ollama` | `embed` (also the default) |

## Chunkers

`semantic(options?)`, `sentence(options?)` and `full(options?)` each return a
function from a string to an async generator of `[text, embedding]` pairs.

| Option | Default | `semantic` | `sentence` | `full` |
| --- | --- | --- | --- | --- |
| `embed` | returns `[]` | yes | yes | yes |
| `split` | `0` | yes | yes | yes |
| `hardSplit` | `"char"` | yes | yes | yes |
| `splitMode` | `"sentence"` | yes | yes | |
| `method` | `"SD"` | yes | | |
| `methodOptions` | `{}` | yes | | |
| `zScoreThreshold` | `2` | yes | | |
| `overlap` | `0` | yes | | |
| `maxChunkSize` | `0` | yes | | |
| `minChunkSize` | `0` | yes | | |

`zScoreThreshold` applies to `"SD"` only; `methodOptions.zScoreThreshold`
overrides it. What each option does is in
[Strategies & tuning](/semantic-chunker/strategies/).

```javascript
import { sentence } from "@johnhenry/semantic-chunker";

const text = "Pigs like to roll around in mud.";
for await (const [chunk] of sentence({ split: 12, hardSplit: "word" })(text)) {
  console.log(JSON.stringify(chunk));
}
// "Pigs like to"
// " roll around"
// " in mud."
```

## `dropoffMethods`

The detection functions `semantic()` uses. The first argument is always
`{ index, dropoff }[]`; each returns the chosen `index` values in order.

| Function | Further arguments (defaults) |
| --- | --- |
| `findSignificantDropoffsSD` | `zScoreThreshold` (2) |
| `findSignificantDropoffsIQ` | `iqrMultiplier` (1.5) |
| `findSignificantDropoffsMAD` | `madMultiplier` (3) |
| `findSignificantDropoffsPercentChange` | `percentThreshold` (20) |
| `findSignificantDropoffsMA` | `windowSize` (3), `deviationThreshold` (1.5) |
| `findSignificantDropoffsLM` | `sensitivity` (0.2) |
| `findSignificantDropoffsCUSUM` | `threshold` (5) |
| `findSignificantDropoffsChangePoint` | none; never picks the last position |
| `findSignificantDropoffsHampel` | `windowSize` (7), `nSigma` (3) |
| `findSignificantDropoffsModifiedZScore` | `threshold` (3.5) |

There is no `Agentic` entry: that method is available only as
`method: "Agentic"`.

## Adapters

`xenova({ transformers, model?, accessToken?, pipelineOptions? })` returns an
embed function. `transformers` is required: a `pipeline` function or a module
that has one. See [Embedders](/semantic-chunker/embedders/).

## Types

Exported from the main entry:

```ts
import type {
  SemanticOptions,
  SentenceOptions,
  FullOptions,
  EmbedFunction,
  Embedding,
  EmbeddedChunk,
  Chunker,
  Corpus,
  Dropoff,
  DropoffMethod,
  MethodOptions,
  SplitMode,
  HardSplit,
} from "@johnhenry/semantic-chunker";
```

`XenovaOptions` is exported from `@johnhenry/semantic-chunker/embed/xenova`.

## Errors

| Case | What happens |
| --- | --- |
| Unknown `method` | `Error: Unknown method: …`, when you iterate, not when you create the chunker |
| Unknown `splitMode` | `Error: Unknown split mode: …`, when you iterate |
| `xenova()` without a `pipeline` | `TypeError`, immediately |
| `embed` throws or rejects | the error reaches your `for await` loop |
| No `embed` | no error: [no boundaries](/semantic-chunker/#no-embedder-means-no-boundaries--and-no-error) |
