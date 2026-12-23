---
title: CLI
description: "The laya command from @johnhenry/laya-cli: predict, bench and quantize, their flags and exit codes, and how to get a GPU backend."
sidebar:
  order: 8
---

The `laya` command runs under Node 24 or later and Bun 1.2 or later.

## Get a GPU backend

`@johnhenry/laya-cli` does not depend on a GPU backend: both are optional peers. Plain `npx @johnhenry/laya-cli` installs neither, so it runs on the **CPU reference**, which takes tens of seconds per case on the published checkpoints. Name the backend next to it:

```bash
npx -p @johnhenry/laya-cli -p @johnhenry/backend-mlx laya predict …      # Apple Silicon
npm install @johnhenry/laya-cli @johnhenry/backend-mlx                   # or install both
```

:::caution[WebGPU versions]
`laya-cli` 0.3.1 accepts `backend-webgpu` up to 0.5, and the latest is 0.6. Adding the CLI to a project that already has 0.6 fails with `ERESOLVE`. Pin the backend: `npm install @johnhenry/laya-cli @johnhenry/backend-webgpu@0.5`.
:::

The examples below write `laya` for short.

## `laya predict`

```bash
laya predict --model aac6fef/laya-mlx \
  --state "I was billed twice. Please refund the duplicate." \
  --questions '{"department": {"type": "choice", "instructions": "Who should handle this?", "criteria": ["billing", "technical", "sales"]}}'

laya predict --route --state @email.json --questions @questions.json   # pick the checkpoint by language
```

It prints the result as JSON, formatted as `laya-mlx predict` formats it.

| flag | |
|---|---|
| `--model <id\|path>` | Hub repo or local checkpoint (default `aac6fef/laya-mlx`) |
| `--state <json\|@file\|text>` | parsed as JSON when it is valid JSON, otherwise plain text |
| `--state-file <file>` | a JSON state file |
| `--questions <json\|@file\|file>` | question definitions |
| `--route` | choose the checkpoint with the [router](/laya-js/router-and-presets/); `--model` then names a checkpoint (`english`, `multilingual`, `typed-decisions` or an alias) |
| `--lang <code>`, `--task <name>` | routing hints, with `--route` |
| `--backend auto\|mlx\|webgpu\|cpu` | default `auto` |
| `--dtype f16\|f32` | default `f16` |
| `--device gpu\|cpu` | MLX device |
| `--subfolder`, `--revision`, `--batch-size` (16), `--offline` | |

Exit codes: 0 on success, 2 for a usage error, 1 for a runtime error. Errors and warnings go to stderr.

## `laya bench`

```bash
laya bench --backend mlx
```

Times end-to-end `predict` calls: P50 and P95 for one question, throughput for 50 questions, load time, peak MLX memory and the machine. `--iterations` (50), `--warmup` (5), `--batch-size` (64) and `--json` change the run and the output. A long run measures a thermally throttled machine on a fanless Mac.

## `laya quantize`

```bash
laya quantize --model aac6fef/laya-mlx --bits 8 --out ./laya-mlx-q8
```

`--model`, `--bits` and `--out` are what you need; `--offline`, `--revision` and `--subfolder` work as for `predict`. The other flags are listed on [Quantized checkpoints](/laya-js/quantized-checkpoints/#making-one).
