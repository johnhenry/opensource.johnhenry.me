---
title: "Writing effects and shaders"
description: "Write your own canvas-fx effects in JavaScript or GLSL, and the rest of the package's JavaScript API."
sidebar:
  order: 2
---

## Import paths

With npm and a bundler, import from `@johnhenry/canvas-fx/effects.mjs` and
the other modules below. From a CDN, use the same `src/` directory as
`global.mjs`, so the page has one effect registry:

```html
<script type="module">
  import "https://cdn.jsdelivr.net/npm/@johnhenry/canvas-fx/src/global.mjs";
  import { definePixelEffect } from "https://cdn.jsdelivr.net/npm/@johnhenry/canvas-fx/src/effects.mjs";

  definePixelEffect("invert", (image) => {
    for (let i = 0; i < image.data.length; i += 4) {
      for (let c = 0; c < 3; c++) image.data[i + c] = 255 - image.data[i + c];
    }
    return image;
  });
</script>

<pixel-canvas effects="invert"><img src="photo.jpg" alt="A negative"></pixel-canvas>
```

From esm.sh, leave out `src/`: `…/canvas-fx@VERSION/global.mjs` and
`…/canvas-fx@VERSION/effects.mjs` share one registry (since 0.2.0), while a
`src/` path is a separate copy.

If a page can't fetch modules, for example a sandboxed frame that allows only
`blob:` scripts, see
[Loading without network access](https://github.com/johnhenry/canvas-fx#loading-without-network-access)
in the README.

## A JavaScript effect

`definePixelEffect(name, apply, options)` registers `name(…)` for the
`effects` attribute and a `<pixel-name>` element. Names are lowercase
letters, digits and hyphens.

```js
import { definePixelEffect, number } from "@johnhenry/canvas-fx/effects.mjs";

definePixelEffect(
  "posterize",
  (image, params) => {
    const step = 255 / (number(params.levels, 4, { min: 2 }) - 1);
    for (let i = 0; i < image.data.length; i += 4) {
      for (let c = 0; c < 3; c++) image.data[i + c] = Math.round(image.data[i + c] / step) * step;
    }
    return image;
  },
  { params: ["levels"] },
);
```

```html
<pixel-canvas effects="posterize(3)"><img src="photo.jpg" alt="A photo"></pixel-canvas>
<pixel-canvas><pixel-posterize levels="3"><img src="photo.jpg" alt="A photo"></pixel-posterize></pixel-canvas>
```

`apply(image, params, context)` gets an `ImageData` and returns one (or
changes the one it got). `params` holds strings by name, plus `params.args`
for extra positional values. `context` is `{ time, frame, pointer }`:
seconds on the canvas's clock, the redraw count, and the pointer as
`{ x, y, inside, down }` in image pixels, or `null`.

| Option | Meaning |
|---|---|
| `params` | Parameter names, in the order positional values fill them |
| `element` | `false` to skip the `<pixel-name>` element |
| `pointer` | `true` to redraw as the pointer moves |
| `gpu` | A shader version for `<pixel-canvas gpu>` (below) |

Helpers from the same module:

| Function | Result |
|---|---|
| `number(value, fallback, { min, max })` | A clamped number; `%` divides by 100 and `deg` is dropped |
| `parseColor(css)` | `[r, g, b, a]` (0-255), or `null` |
| `unquote(value)` | The value without surrounding quotes |
| `random(seed)` | A repeatable generator of numbers in `[0, 1)`; use it instead of `Math.random()` so a paused canvas doesn't flicker |
| `luminance(r, g, b)` | Perceived brightness, 0-255 |

### An effect element with its own state

Extend `PixelEffect` and override `apply()`. Attribute changes redraw by
themselves; call `invalidate()` after any other change.

```js
import { PixelEffect } from "@johnhenry/canvas-fx/effects.mjs";

customElements.define("fade-rows", class extends PixelEffect {
  #every = 2;
  set every(value) {
    this.#every = value;
    this.invalidate();
  }
  apply(image) {
    for (let y = 0; y < image.height; y += this.#every) {
      for (let x = 0; x < image.width; x++) image.data[(y * image.width + x) * 4 + 3] /= 2;
    }
    return image;
  }
});
```

```html
<pixel-canvas><fade-rows><img src="photo.jpg" alt="A photo"></fade-rows></pixel-canvas>
```

## A shader

`<pixel-shader>` runs the GLSL fragment shader in its script child:

```html
<pixel-canvas fps="30">
  <pixel-shader strength="0.03">
    <script type="x-shader/x-fragment">
      vec2 offset = vec2(sin(v_uv.y * 30.0 + u_time * 4.0) * u_strength, 0.0);
      color = texture(u_image, v_uv + offset);
    </script>
    <img src="photo.jpg" alt="A photo, rippling">
  </pixel-shader>
</pixel-canvas>
```

Declared for you: `u_image`, `u_resolution`, `u_time`, `u_frame`,
`u_pointer` (`vec3`: x, y, and 1 while over the canvas), `v_uv` (0-1 from the
top left) and the output `color`. Any other `u_name` you use is a `float` set
from the `name` attribute (`u_line_width` reads `line-width`).

Without a `main()`, your code is the body of one, with `vec4 pixel` already
read and written to `color`. A shader starting with `#version` is used as it
is. A shader that doesn't compile fires `error` on the `<pixel-canvas>`.

`definePixelShader(name, code, { params })` makes a shader a named effect:

```js
import { definePixelShader } from "@johnhenry/canvas-fx/shader.mjs";

definePixelShader("vignette", `
  float d = distance(v_uv, vec2(0.5));
  color = vec4(pixel.rgb * smoothstep(0.8, u_size, d), pixel.a);
`);
```

```html
<pixel-canvas effects="vignette(0.3) palette(gameboy)"><img src="photo.jpg" alt="A photo"></pixel-canvas>
```

## A GPU version of your own effect

A JavaScript effect runs the whole chain on the CPU unless it also has a
`gpu` shader. `gpuShader()` adds the declarations above and two helpers,
`pixelAt()` and `sampleAt(p)`.

```js
import { definePixelEffect } from "@johnhenry/canvas-fx/effects.mjs";
import { gpuShader } from "@johnhenry/canvas-fx/gpu.mjs";

definePixelEffect(
  "negative",
  (image) => {
    for (let i = 0; i < image.data.length; i += 4) {
      for (let c = 0; c < 3; c++) image.data[i + c] = 255 - image.data[i + c];
    }
    return image;
  },
  {
    gpu: {
      fragment: gpuShader(`void main() {
  vec4 c = sampleAt(pixelAt());
  color = vec4(1.0 - c.rgb, c.a);
}`),
    },
  },
);
```

`gpu.uniforms(params, size, context)` supplies the shader's uniforms, and
`gpu.supports(params)` returns `false` for settings that need the CPU.

## The rest of the JavaScript API

| Module | Exports |
|---|---|
| `@johnhenry/canvas-fx` | Every element class (`PixelCanvas`, `PixelSprite`, …), unregistered, plus `definePixelEffect`, `getPixelEffect`, `parseEffects`, `PixelEffect`, `effectRegistry`, `definePixelShader`, `runShader`, `dominantColors`, `toHex` |
| `…/effects.mjs` | The above from `effects.mjs`, the helpers, `resolveParams`, `interpolateEffects`, `gpuPass` |
| `…/shader.mjs` | `definePixelShader`, `runShader`, `shaderParams`, `shaderGpu` |
| `…/gpu.mjs` | `gpuShader`, `PRELUDE`, `gpuAvailable`, `sharedContext`, `pipelineFor`, `resetGpu`, `gpuEvents` |
| `…/gif.mjs` | `encodeGIF(frames, { delay, loop })`, from `ImageData` frames to GIF bytes |
| `…/quantize.mjs` | `dominantColors(image, count)`, `toHex([r, g, b])` |

`effectRegistry` fires `define` when an effect is registered.

Browsers limit the WebGL contexts a page can hold. When the shared one is
lost and restored, the pipelines are rebuilt and every
`<pixel-canvas gpu>` redraws. `resetGpu()` throws the context and pipelines
away on purpose; `gpuEvents` fires `restore` after either, for code that
draws with `pipelineFor()` itself.
