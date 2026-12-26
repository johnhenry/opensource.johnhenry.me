---
title: "Getting started"
description: "Using pixel-canvas: what it can draw, sizing, when it redraws, chaining, animation, colors from the image and saving the result."
sidebar:
  order: 1
---

Load every element from a CDN, or install the package and import
`@johnhenry/canvas-fx/global.mjs`. Then put a source inside a
`<pixel-canvas>` and list the effects:

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/@johnhenry/canvas-fx/src/global.mjs"></script>

<pixel-canvas width="120" effects="adjust(contrast 1.2) palette(1bit, floyd-steinberg)">
  <img src="portrait.jpg" alt="A portrait, dithered">
</pixel-canvas>
```

The [overview](/canvas-fx/) lists the effects, their parameters, the events
and the CSS parts.

## Sources

The source is the first element inside that is an `<img>`, `<video>` or
`<canvas>`, or that has a `canvas` property, such as
[`<pixel-sprite>`](/canvas-fx/#pixel-art-as-text). Your own element is a
source too: give it a `canvas` and fire `framechange` when it redraws.

```js
customElements.define("my-plasma", class extends HTMLElement {
  canvas = Object.assign(document.createElement("canvas"), { width: 64, height: 64 });
  draw() {
    // paint this.canvas, then:
    this.dispatchEvent(new Event("framechange"));
  }
});
```

```html
<pixel-canvas effects="palette(pico-8, ordered) crt()"><my-plasma></my-plasma></pixel-canvas>
```

A `<video>` showing a camera (`getUserMedia()`) is redrawn on every frame, so
`chroma-key(lime)` over a CSS background makes a virtual backdrop.

## Size

The source is drawn at its own size, or scaled to `width` (or `height`)
keeping its aspect ratio. That working size is what the effects see:
`mosaic(8)` is eight working pixels. The element sizes like an image, so set
its `inline-size` in CSS to scale the result up.

## When it redraws

At most once a frame: when an image loads or changes `src`, on every frame of
a playing video or sprite, when `effects`, `width`, `height` or anything
inside changes, and when an effect calls `invalidate()`. `render()` draws at
once.

Effects that change over time (`glitch()`, `wave()`, your own) need a clock.
Add `fps` to animate a still image:

```html
<pixel-canvas fps="24" effects="wave(3, 24) glitch(0.2)">
  <img src="poster.jpg" alt="A poster">
</pixel-canvas>
```

## Chaining

A `<pixel-canvas>` is itself a source, so one can sit inside another. The
inner one's result goes through the outer one's effects:

```html
<pixel-canvas effects="crt()">
  <pixel-canvas effects="mosaic(4) palette(gameboy)">
    <img src="photo.jpg" alt="A photo">
  </pixel-canvas>
</pixel-canvas>
```

## Transitions

With `transition="400ms"`, changing `effects` animates. Numbers in the same
effects are interpolated; a different list of effects cross-fades.

```js
const element = document.querySelector("pixel-canvas");
element.setAttribute("effects", "mosaic(16) palette(1bit)");
```

## Colors from the image

`swatches="3"` publishes the result's three most common colors as
`--pixel-swatch-1` to `--pixel-swatch-3`, on the element and on whatever
`swatches-target` selects. The `palette` property lists them.

```html
<pixel-canvas swatches="3" swatches-target="html" width="64">
  <img src="album.jpg" alt="Album cover">
</pixel-canvas>
<style>
  body { background: var(--pixel-swatch-1); color: var(--pixel-swatch-3); }
</style>
```

## The GPU

Add `gpu` to run the chain on WebGL2. It does so only when every step can:
`glitch`, `palette(auto)`, Floyd-Steinberg dithering and JavaScript effects
run on the CPU. The `renderer` property says which ran (`"gpu"` or `"cpu"`).

## Saving the result

```js
const element = document.querySelector("pixel-canvas");

const png = await element.toBlob("image/png");
const gif = await element.toGIF({ duration: 2, fps: 12 }); // or { frames, loop }
const video = await element.record({ duration: 5, fps: 30 });
const stream = element.captureStream(30); // for a <video> or WebRTC
const text = await element.toText();      // characters, one line per row
```

`toGIF()` uses the working size and keeps exact colors for frames with up to
255 of them; `loop: -1` plays once. `record()` makes WebM where the browser
can, otherwise MP4. Effects that change over time need `fps` (or a playing
video) to move while you capture. `toText()` returns the characters that
`glyphs()` drew, or converts the result with the `cell`, `chars`, `font`,
`mode` and `background` options you pass.

To record a whole `<video>` source, pass `until: "ended"`. It takes the video
back to its start, plays it once, and resolves when it ends:

```js
const controller = new AbortController();
const video = await element.record({
  until: "ended",
  signal: controller.signal, // controller.abort() gives up
  onProgress: ({ time, duration }) => console.log(time / duration),
});
```

The recording runs in real time and has no sound. The browser must allow the
video to play: unless it is `muted`, call `record()` from a click or a key
press. A live stream has no end, so use `duration` for a camera. In a hidden
page, frames are drawn on a timer, which browsers may slow to once a second.

## Images from other origins

An image from another origin can be read only if its server sends CORS
headers and the `<img>` has `crossorigin`. Otherwise the element fires
`error` and shows the original image.
