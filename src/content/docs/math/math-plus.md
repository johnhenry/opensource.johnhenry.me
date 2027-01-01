---
title: math-plus
description: Twenty-two focused npm packages for numeric computing — tensors, autograd, WASM kernels, WebGPU and MLX devices, safetensors, dataframes, FFT, signal, image, and units.
planet: tensor
sidebar:
  order: 5
---

Math Plus is a family, not a package. Install only what you need.

```bash
npm install @johnhenry/math-plus-tensor-core
```

Everything below is published independently under `@johnhenry/math-plus-*`, so a project that wants an FFT doesn't pull in a WebGPU backend or an ONNX runtime. There are 22 npm packages and one PyPI package, and they need Node.js 26 or later. On Node.js 24, `npm install` picks an older version that still accepts it, without a word: use Node.js 26.

## The pages here

The clusters each get a page of their own — the tables below are the map; the cluster pages are where the traps live:

- [Tensors](/math/math-plus-tensor/) — tensor-core, autograd, compile, WASM, the WebGPU / MLX / CPU device packages, safetensors and the canonical erf, and how to actually pick a backend (spoiler: there is no `setBackend()`; devices are explicit, and a measured rule decides when a GEMM is worth sending to WebGPU)
- [Signal & media](/math/math-plus-signal/) — fft, signal, image, and every deliberate NumPy/SciPy convention deviation in one table
- [Data](/math/math-plus-data/) — frame-arrow, frame-parquet, data, scalar-types, and the bigint/null/laziness traps
- [Interop & telemetry](/math/math-plus-interop/) — mcp, the PyPI-side Python bridge, telemetry
- [Units, special functions and bridges](/math/math-plus-bridges/) — unit, special, adapter-math, adapter-onnx

Each package also has a full README in the [repo](https://github.com/johnhenry/math-plus), and `examples/` there has a runnable walkthrough per cluster.

## Tensors

| Package | Purpose |
|---|---|
| `tensor-core` | Typed n-dimensional arrays — dtypes, strides and views, broadcasting, `.npy` I/O. Start here. |
| `tensor-autograd` | Reverse-mode automatic differentiation over `tensor-core` tensors |
| `tensor-compile` | Elementwise expression IR and fusion — trace once, execute fused |
| `tensor-wasm` | Rust→WASM CPU kernels, flat-numeric extern-C ABI with no wasm-bindgen marshalling on hot paths; a blocked SIMD GEMM (~37 GFLOP/s at 1024³ on an M2) |
| `tensor-webgpu` | WebGPU device facade over laya-js's `@johnhenry/backend-webgpu`: GEMM, fused attention, IR fusion. Browsers, Deno, and Node/Bun via Dawn. |
| `tensor-mlx` | Experimental MLX (Metal) device over `@johnhenry/backend-mlx`, with explicit async transfers. Apple Silicon; Node, Bun, Deno. |
| `tensor-cpu` | The CPU reference `Backend` for the `@johnhenry/tensor-backend` contract, on tensor-core's kernels |
| `safetensors` | safetensors reader/writer with lazy file, Blob and HTTP-Range reads |
| `special` | The one canonical double-precision `erf`/`erfc`/GELU, shared by tensor-core and frame-arrow |

Details, backend selection, [RFC 0001](/math/math-plus-tensor/#the-device-contract-rfc-0001)'s device decision, and traps: [the tensor cluster page](/math/math-plus-tensor/).

The device packages share their contract and runtimes with [laya-js](/laya-js/): `tensor-webgpu` and `tensor-mlx` sit on its `backend-webgpu` and `backend-mlx`, and its `backend-cpu` re-exports `tensor-cpu`.

## Data

| Package | Purpose |
|---|---|
| `frame-arrow` | Immutable, expression-oriented `Frame`/`Series` dataframes on Apache Arrow |
| `frame-parquet` | Parquet read/write into `frame-arrow`, built on hyparquet |
| `data` | Async dataset pipelines — a curated `data` namespace |

Details and traps: [the data cluster page](/math/math-plus-data/) (`scalar-types` is covered there too).

## Signal, media, and numerics

| Package | Purpose |
|---|---|
| `fft` | `ComplexTensor` plus `fft`/`ifft`/`rfft`/`irfft` |
| `signal` | `convolve`, `stft`/`istft`, `welch` and the other spectral estimates, `findPeaks`, `butter`, `sosFilter`/`sosfiltfilt`, `resamplePoly` |
| `image` | resize and normalize tensor operations |

Details, and where they differ from NumPy and SciPy: [the signal & media cluster page](/math/math-plus-signal/).

## Types, bridges, and infrastructure

| Package | Purpose |
|---|---|
| `scalar-types` | Re-exports `@johnhenry/math`'s `ComplexNumber`, `Rational`, `Decimal` with tensor-facing traits |
| `unit` | Unit and dimension scalar type — magnitude plus dimension metadata, parsing, formatting |
| `adapter-math` | Bridge between `@johnhenry/math`'s matrices and `Symbolic` expressions and the tensor side |
| `adapter-onnx` | ONNX Runtime Web wrapper — `onnx.load(source)` / `model.run(inputs)` |
| `mcp` | MCP server exposing symbolic evaluation and guarded tensor/linalg computation to agents |
| `telemetry` | Shared event schema and sink registry — a stable stream any UI can consume |
| `web` | One import and offline single-file bundles for browsers and Workers |

`mcp`, `telemetry`, and the Python bridge get a page: [interop & telemetry](/math/math-plus-interop/). `unit`, `adapter-math`, `adapter-onnx` and `special` are on [units, special functions and bridges](/math/math-plus-bridges/).

## One import for a browser or Worker

`@johnhenry/math-plus-web` re-exports `fft`, `signal`, `unit`, `image`, `tensor`, `autograd`, `adapterMath` and `frameArrow` as namespaces, so one dependency covers the family in a browser.

```js
import { fft, signal, unit } from '@johnhenry/math-plus-web'; // for a bundler
import { Unit } from '@johnhenry/math-plus-web/bundle/unit';  // a ready-built single file

unit.Unit.of(1, 'kHz').to('Hz').value; // 1000
Unit.of(1, 'kHz').to('Hz').value; // 1000
```

The files under `/bundle` are minified ES modules with no import specifiers and no Node built-ins, so their text can be loaded into a Worker, an iframe or a sandbox from a Blob URL and run offline. `/bundle` is everything in one file, `/bundle/<name>` is one package, and `dist/bundle/sizes.json` lists their sizes.

- Two standalone bundles each carry their own copy of `tensor-core`, so a tensor from one is not an instance of the other's `Tensor`. Use the all-in-one `/bundle` when values cross packages.
- The compute backends (`tensor-wasm`, `tensor-webgpu`, `tensor-mlx`), `frame-parquet`, `safetensors`, `mcp` and `adapter-onnx` are not included.
- Minifying removes comments: ship `dist/bundle/LICENSES.txt` with any bundle you redistribute.

## On the WASM SIMD benchmark

`tensor-wasm` has a benchmark asserting SIMD kernels beat scalar ones. It is deliberately **not** chained into `npm test`.

The reason is measurement, not correctness: the same commit measured a 1.12× gain on one runner and 1.01× with zero variance on another. Any threshold low enough to pass the slower machine would also pass a real regression to parity, which makes the assertion worthless as a gate. It runs via `npm run test:bench` where a human reads the number.

## Not on npm

`johnhenry-math-plus-interop` publishes to **PyPI**, not npm, as the Python interop bridge (module `math_plus_interop`).
