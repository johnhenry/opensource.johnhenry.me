---
title: 'math-plus: signal & media'
description: The fft, signal, and image packages — SciPy's useful slice in pure JS, with the convention deviations you need to know before porting NumPy/SciPy code.
planet: tensor
sidebar:
  order: 7
---

Three packages, all pure JS (no WASM, no GPU — "reference now, native later"), all `Tensor`-in/`Tensor`-out on [`tensor-core`](/math/math-plus-tensor/), all differential-tested against real NumPy/SciPy oracles.

| Package | What it is |
|---|---|
| `@johnhenry/math-plus-fft` | `ComplexTensor` + `fft`/`ifft`/`fftPadded`/`fft2`/`fftn`/`fftshift`/`rfft`/`irfft` |
| `@johnhenry/math-plus-signal` | `convolve`/`correlate`, `stft`/`istft`/`welch`, `findPeaks`, `butter`+`sosFilter`+`freqz`, `resamplePoly` |
| `@johnhenry/math-plus-image` | `resize` (nearest/bilinear) + `normalize` for ML/media pipelines |

```bash
npm install @johnhenry/math-plus-fft @johnhenry/math-plus-signal @johnhenry/math-plus-image
```

```js
import { Tensor } from '@johnhenry/math-plus-tensor-core';
import { welch, stft, istft, butter, sosfiltfilt } from '@johnhenry/math-plus-signal';

const x = Tensor.from(new Float64Array(100).map((_, i) => Math.sin(i / 3)), { dtype: 'f64' });

const { freqs, Pxx } = welch(x, { fs: 100, nperseg: 32 }); // 17 one-sided bins, up to 50 Hz
const { Zxx } = stft(x, { nperseg: 32 }); // ComplexTensor [17 bins, 8 frames]
const { x: back } = istft(Zxx); // matches x for its 100 samples, then padding
const smooth = sosfiltfilt(butter(4, 0.2, { btype: 'lowpass' }), x); // zero-phase
```

## Spectral functions follow SciPy

`welch`, `periodogram`, `csd`, `coherence`, `spectrogram`, `stft` and `istft` take SciPy 1.16's options (camelCased) and give the same results as SciPy with the same arguments. That includes one-sided output by default, `fs` (default 1), `nfft` of any length, `axis`, `scaling`, and, for `stft`, `boundary: "zeros"` with `padded: true`. `nperseg` may be any length; the default is 256, or `min(256, n)` for `welch` and `spectrogram`, and a segment longer than the signal is clamped with SciPy's warning (pass `onWarning` to capture or silence it). `getWindow`, `WINDOW_NAMES`, `checkNOLA` and `checkCOLA` mirror the SciPy functions, and `correlate2D` and `applyTimeDomainOp` sit beside `convolve`/`correlate`. `@johnhenry/math-plus-signal/web` exports the spectral and filtering functions plus `Tensor` for browsers and Workers.

Code written for signal 0.1 needs changes (`welch` returns `{ freqs, Pxx }` and `stft` returns `{ freqs, times, Zxx }` with frequency first); the [package README](https://github.com/johnhenry/math-plus/tree/main/packages/signal#readme) has the migration tables.

## Where this still differs from NumPy/SciPy

| You expect (NumPy/SciPy) | You get here |
|---|---|
| `np.fft.rfft(x)` returns N/2+1 bins | The `fft` package's `rfft` returns **the full N-point Hermitian spectrum**: `rfft(x).size === x.size` |
| FFT of any length | The `fft` package is **power-of-two only** for `fft`/`ifft`/`rfft`; `fftPadded` zero-pads a 1-D `ComplexTensor`, and there is no padded variant of `fft2`/`fftn` |
| `butter` SOS coefficients match SciPy's | End-to-end filter behaviour matches to 1e-6; section-by-section coefficients do not. SOS output only |
| `resample_poly` bit-compatibility | Hamming-windowed sinc (not Kaiser β=5.0), direct upsample-then-convolve: a performance gap |
| Output dtype follows input | **fft and signal always emit f64** |

`Tensor.from([...])` defaults to **f32**, so pass `{ dtype: "f64" }` when you build inputs for this cluster.

## Argument-order gotchas

- `sosFilter(sos, signal)` — filter first, scipy's order.
- `butter(order, wn, { btype })` — `wn` normalized to **Nyquist = 1**,
  strictly `0 < wn < 1`; bandpass/bandstop take a `[low, high]` tuple.
- `resamplePoly(signal, up, down)` — positional positive integers,
  GCD-reduced internally.
- `resize(img, { height, width })` — named fields, height first, and the
  layout is **channel-last** (`[H, W, C]` / `[N, H, W, C]`) with no layout
  option: an NCHW tensor of the right rank is silently misinterpreted.

## image: deliberately not an image library

Float dtypes only (uint8 pixels are explicitly out of scope in v1 — no
rounding/clamping semantics designed yet). No alpha or color-space
awareness: channels are opaque independent scalars, so RGBA alpha
interpolates like any other channel. Bilinear uses half-pixel centers with
edge clamping (TF/PyTorch `align_corners=false`); no antialiasing on
downscale, no bicubic/lanczos.

## findPeaks semantics worth knowing

Endpoints are never peaks; plateaus report their floor-midpoint index;
filters apply `height` → `prominence` → `distance` in that order, with
distance ties resolved greedily tallest-first (scipy's algorithm). The
distance filter carries a perf regression test from issue #101 — it was
accidentally O(n²) (4.6 s at 40k candidate peaks) and is now near-linear.

## Where the deeper docs are

Each package's README in the [math-plus repo](https://github.com/johnhenry/math-plus)
carries full API tables, and `examples/04-fft-and-signal.mjs` /
`examples/05-image-ops.mjs` there are runnable. SciPy differential tests
skip (never fail) without a Python oracle — set
`MATH_PLUS_SCIPY_ORACLE_PYTHON` to run them locally.
