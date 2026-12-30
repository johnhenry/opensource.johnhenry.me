---
title: Standalone libraries
description: The laya-js building blocks that are useful without Laya - hf-cache, pyjson, langdetect-lite, modernbert and tensor-backend.
sidebar:
  order: 9
---

These five packages do not need a Laya checkpoint. Each README has the full API and its limitations.

## `@johnhenry/hf-cache`

[README](https://github.com/johnhenry/laya-js/tree/main/packages/hf-cache#readme). Downloads Hugging Face Hub files into the same cache layout as Python's `huggingface_hub` (Node, Bun, Deno), or into the Cache API (browsers). No dependencies.

```ts
import { fetchFile, HfCacheError, resolveFile, snapshot } from "@johnhenry/hf-cache";

const path = await resolveFile("aac6fef/laya-mlx", "rl_agent_config.json");
const { dir, files, commit } = await snapshot("aac6fef/laya-mlx", { allowPatterns: ["*.json", "tokenizer/"] });
const blob = await fetchFile("aac6fef/laya-mlx", "rl_agent_config.json");

try {
  await resolveFile("aac6fef/laya-mlx", "no-such-file", { offline: true });
} catch (e) {
  if (e instanceof HfCacheError) console.log(e.code); // for example "OfflineCacheMiss"
}
```

In browsers `resolveFile` returns the cache key URL instead of a path, and `resume: true` lets a later call [continue an interrupted download](/laya-js/runtimes/#resume-a-download). `partSize` sets the size of the parts (default 32 MiB), and `clearParts(repo)` from `@johnhenry/hf-cache/browser` deletes the parts of downloads that you never finished. `HfCacheError.code` is one of `EntryNotFound`, `RepoNotFound`, `RevisionNotFound`, `GatedRepo`, `Unauthorized`, `OfflineCacheMiss`, `InvalidFilename` or `HttpError`.

### Environment variables

On Node and Bun, `laya`'s `load` reads these through `hf-cache`:

| variable | |
|---|---|
| `HF_HUB_CACHE`, then `HUGGINGFACE_HUB_CACHE`, `HF_HOME`, `XDG_CACHE_HOME` | where the cache is (default `~/.cache/huggingface/hub`) |
| `HF_TOKEN`, then `HUGGING_FACE_HUB_TOKEN` | the Hub token |
| `HF_TOKEN_PATH` | the token file, otherwise `$HF_HOME/token` |
| `HF_HUB_OFFLINE` | `1`, `ON`, `YES` or `TRUE`: never use the network |

Options passed in code (`cacheDir`, `token`, `offline`) win over them.

## `@johnhenry/pyjson`

[README](https://github.com/johnhenry/laya-js/tree/main/packages/pyjson#readme). Python's `json.dumps`, `repr(float)`, `"%g"` and `round()`, byte for byte. Use it when a JavaScript port has to produce exactly the strings a Python program would.

```js
import { dumps, loads, pyFloat, pyFormatG, pyRound } from "@johnhenry/pyjson";

dumps({ a: [1, 2.5, null], b: "é" });      // '{"a": [1, 2.5, null], "b": "\\u00e9"}'
dumps({ b: "é" }, { ensureAscii: false }); // '{"b": "é"}'
dumps(pyFloat(1));                         // '1.0'
pyRound(2.675, 2);                         // 2.67
pyFormatG(0.10058280825614929, 4);         // '0.1006'
dumps(loads("[1.0, 9007199254740993]"));   // '[1.0, 9007199254740993]'
```

## `@johnhenry/langdetect-lite`

[README](https://github.com/johnhenry/laya-js/tree/main/packages/langdetect-lite#readme). Script and Latin-language detection with no model. It answers one question: can an English-only checkpoint read this text?

```js
import { analyse, detectScript, isEnglish } from "@johnhenry/langdetect-lite";

detectScript("客户被重复扣款要求退款");   // "han"
isEnglish("Please refund invoice 4411"); // true
analyse({ subject: "Refund", body: "Der Kunde wurde zweimal belastet und nicht erstattet" });
// { script: "latin", …, language: "de", is_english: false, … }
```

The Latin-language guess is a stopword and diacritic heuristic for 8 languages. Short input usually stays undecided.

## `@johnhenry/modernbert`

[README](https://github.com/johnhenry/laya-js/tree/main/packages/modernbert#readme). The ModernBERT / mmBERT encoder on any [backend](/laya-js/backends/), loaded from safetensors. You tokenize the text yourself, with special tokens.

```ts
import { readFile } from "node:fs/promises";
import { readSafetensors } from "@johnhenry/math-plus-safetensors";
import { createMlxBackend } from "@johnhenry/backend-mlx";
import { loadModernBert, parseModernBertConfig, safetensorsWeights } from "@johnhenry/modernbert";

const backend = createMlxBackend();
const config = parseModernBertConfig(JSON.parse(await readFile("encoder/config.json", "utf8")));
const weights = safetensorsWeights(readSafetensors(await readFile("model.safetensors")));
const encoder = await loadModernBert(backend, config, weights);

// Token ids and mask, row-major [B, L]. Result: one mean-pooled vector per row, [B * hidden].
declare const inputIds: Int32Array, attentionMask: Uint8Array, B: number, L: number;
const vectors = await encoder.embedToHost(inputIds, attentionMask, B, L);
encoder.dispose();
```

With a Laya checkpoint you can skip all of this: [`agent.embed(texts)`](/laya-js/api/#layaagent) tokenizes and pools for you.

## `@johnhenry/tensor-backend`

[README](https://github.com/johnhenry/laya-js/tree/main/packages/tensor-backend#readme). The op contract the backends implement, host-side helpers, and the conformance suite. See [Backends](/laya-js/backends/#the-contract).

```ts
import { host, type Backend, type Tensor } from "@johnhenry/tensor-backend";

// Code written against Backend runs on every implementation.
function attentionScores<T extends Tensor>(b: Backend<T>, q: T, k: T): T {
  return b.scope(() => b.softmax(b.scale(b.matmul(q, b.transpose(k, [0, 2, 1])), 0.125), -1));
}

const x = host("f32", [2, 3], [1, 2, 3, 4, 5, 6]); // for `await backend.fromHost(x)`
```
