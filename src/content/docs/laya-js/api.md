---
title: "@johnhenry/laya API"
description: "The laya package: load() and its options, the LayaAgent methods and properties, shortlists, quantization helpers and createAgent()."
sidebar:
  order: 7
---

This page covers `@johnhenry/laya`. The package [README](https://github.com/johnhenry/laya-js/tree/main/packages/laya#readme) has the full detail, including the lower-level model API.

## `load(modelIdOrPath, options?)`

Resolves a checkpoint, picks a backend and returns a `LayaAgent`. The first argument is a local directory, a Hugging Face repo id, or an `http(s)` base URL.

| option | default | |
|---|---|---|
| `backend` | `"auto"` | a `Backend` instance (you own it), or `"auto"` \| `"mlx"` \| `"webgpu"` \| `"cpu"` |
| `dtype` | `"f16"` | `"f16"` \| `"f32"`; `agent.dtype` reports what is used |
| `device` | | `"gpu"`, `"metal"` or `"cpu"`: selects the MLX device |
| `batchSize` | 16 | rows per forward pass |
| `padToMultiple` | `null` | round the padded length up to a multiple, capped at `max_len` |
| `cachePrompts` | `false` | reuse tokenized question prefixes |
| `compile` | `false` | trace the forward pass with the backend's `compile` (MLX) |
| `quantized` | `"device"` | q8/q4 checkpoints: keep the weights quantized, or `"dequantize"` on the host |
| `warn` | `console.warn` | receives the temperature-clamping warning |
| `resume` | `false` | browsers, Hub repos only: [continue an interrupted download](/laya-js/runtimes/#resume-a-download) |
| `revision`, `token`, `subfolder`, `offline`, `onProgress`, `fetch` | | passed to [`@johnhenry/hf-cache`](/laya-js/libraries/#johnhenryhf-cache) |

The cache location and Hub token can also come from [environment variables](/laya-js/libraries/#environment-variables).

## `LayaAgent`

| member | |
|---|---|
| `predict(state, questions)` | answers every question; see [Questions and answers](/laya-js/questions-and-answers/). `systemOne` is an alias |
| `embed(texts, { maxLength = 512, batchSize = 32 })` | one mean-pooled encoder vector (`Float32Array`) per text |
| `prepare(state, questions)` | the model inputs, without running them |
| `forward(batch)` | one collated batch, outputs read back as f32 |
| `dispose()` | frees the weights, and the backend if `load` created it; safe to call twice |

Properties: `modelId`, `backend`, `dtype`, `config`, `encoderConfig`, `tokenizer`, `batchSize`, `padToMultiple`, `model`, `temperature`, `temperatureByOptions`, and their `…Raw` forms (as the checkpoint ships them, before clamping).

Dispose the old agent before you load another one. Each agent holds its own copy of the weights on the device.

## Shortlists

`predictShortlist(agent, state, questions, { k, embedFn, predictOptions })` keeps the top `k` options (default 20) of every choice question, ranked by cosine similarity between embeddings, then calls `predict` once.

```ts
import { load, predictShortlist, type ShortlistMeta } from "@johnhenry/laya";

const agent = await load("aac6fef/laya-mlx");
const criteria = {
  billing: "invoices, payments, refunds",
  technical: "bugs, outages, integrations",
  sales: "pricing, demos, new purchases",
  security: "phishing, scams, account compromise",
  hr: "hiring, leave, payroll",
};
const result = await predictShortlist(
  agent,
  "I was billed twice this month.",
  { team: { type: "choice", instructions: "Which team should handle this?", criteria } },
  { k: 3 },
);
const meta: ShortlistMeta = result.shortlist.team!;
console.log(meta.labels, meta.scores, meta.passthrough);
agent.dispose();
```

`result.shortlist[id]` is `{ labels, scores, k, n, passthrough }`. The answer's probabilities cover the kept labels only. When `k` is at least the number of options nothing is embedded or dropped: `passthrough` is `true` and `scores` is `null`.

`embedFn` defaults to `agent.embed`. `agent` can also be a [`Router`](/laya-js/router-and-presets/), with `predictOptions` passed as `predict`'s third argument; then you must give your own `embedFn`. `shortlistChoice(state, criteria, embedFn, k)` returns only the kept labels.

## Quantization

| export | |
|---|---|
| `quantizeSafetensors(lazyFile, options)` | quantizes a whole checkpoint file; works in browsers |
| `quantizeMatrix`, `dequantizeMatrix` | one matrix |
| `quantMetadata` | parses and validates a file's quantization metadata |

See [Quantized checkpoints](/laya-js/quantized-checkpoints/).

## Building an agent yourself

`createAgent(parts)` does no I/O: you pass the backend, the two configs, a tokenizer (`loadTokenizer` from `@johnhenry/laya-core`) and a weight source. `readCheckpoint`, `readWeights`, `safetensorsWeights` (from `@johnhenry/modernbert`), `sanitizeName` (upstream PyTorch tensor names to laya-mlx names) and `createBackend(name)` are the pieces `load` is made of.
