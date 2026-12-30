---
title: "Recipes"
description: "Short css-signals examples: pointer parallax, a key chord, an analog clock, a microphone level meter, and reading a value back in JavaScript."
sidebar:
  order: 4
---

Each recipe uses the default `sig` prefix. The JavaScript assumes the page's HTML is already parsed, as it is in a `<script type="module">`.

## Parallax

The progress values start at 0.5, so the layers rest in place until the pointer moves.

```html
<div class="layer back">back</div>
<div class="layer front">front</div>
```

```css
.layer {
  translate:
    calc((var(--sig-pointer-x-progress, 0.5) - 0.5) * var(--depth) * 1px)
    calc((var(--sig-pointer-y-progress, 0.5) - 0.5) * var(--depth) * 1px);
}
.back  { --depth: 10; }
.front { --depth: 40; }

@media (prefers-reduced-motion: reduce) {
  .layer { translate: none; }
}
```

```js
import { createSignals, pointer } from "@johnhenry/css-signals";

createSignals().use(pointer());
```

## Key chord

A chord is a product: this is 1 only while Shift and K are both held.

```html
<p id="chord">Shift + K</p>
```

```css
#chord { opacity: calc(0.3 + 0.7 * var(--sig-key-shift, 0) * var(--sig-key-KeyK, 0)); }
```

```js
import { createSignals, keyboard } from "@johnhenry/css-signals";

createSignals().use(keyboard({ keys: ["KeyK"] }));
```

The properties only change how things look. To run code when a chord is pressed, use a `keydown` listener.

## Analog clock

```html
<div class="clock">
  <i class="hour"></i>
  <i class="minute"></i>
  <i class="second"></i>
</div>
```

```css
.clock { position: relative; width: 100px; height: 100px; border: 2px solid; border-radius: 50%; }
.clock i { position: absolute; left: 49px; bottom: 50%; width: 2px; background: currentColor; transform-origin: bottom; }
.hour   { height: 28px; rotate: calc((var(--sig-date-hour, 0) + var(--sig-date-minute, 0) / 60) * 30deg); }
.minute { height: 38px; rotate: calc((var(--sig-date-minute, 0) + var(--sig-date-second, 0) / 60) * 6deg); }
.second { height: 44px; rotate: calc(var(--sig-date-second, 0) * 6deg); }
```

```js
import { createSignals, date } from "@johnhenry/css-signals";

createSignals().use(date());
```

For a second city, add `date({ timeZone: "Asia/Tokyo" })` and read `--sig-date-asia-tokyo-hour`.

## Audio meter

`meter.remove(source)` stops the source, and `mic.stop()` releases the microphone. Browsers ask for permission, and `microphoneAnalyser()` rejects if it is refused.

```html
<button id="start">Start</button>
<button id="stop" disabled>Stop</button>
<div id="meter"><div id="level"></div></div>
```

```css
#meter { height: 12px; background: #ddd; }
#level { height: 100%; background: tomato; width: calc(var(--sig-audio-level, 0) * 100%); }
```

```js
import { createSignals, audio, microphoneAnalyser } from "@johnhenry/css-signals";

const start = document.querySelector("#start");
const stop = document.querySelector("#stop");
const meter = createSignals({ target: document.querySelector("#meter") });

start.addEventListener("click", async () => {
  start.disabled = true;
  let mic;
  try {
    mic = await microphoneAnalyser();
  } catch {
    start.disabled = false;
    return;
  }
  const source = audio({ analyser: mic.analyser });
  meter.use(source);

  stop.disabled = false;
  stop.addEventListener("click", async () => {
    stop.disabled = true;
    meter.remove(source);
    await mic.stop();
    start.disabled = false;
  }, { once: true });
});
```

In a single-page app, also handle leaving the view while the permission prompt is still open: call `mic.stop()` as soon as it resolves.

## Read a value in JS

The library has no getter. Values are on the target element, so read its computed style. Writes wait for the next animation frame; `flush()` writes what is queued now.

```html
<output id="width"></output>
```

```js
import { createSignals, viewport } from "@johnhenry/css-signals";

const signals = createSignals().use(viewport());
signals.flush();

const read = (key) => getComputedStyle(signals.target).getPropertyValue(signals.name(key)).trim();

document.querySelector("#width").textContent = read("viewport-width");
```

Use `getComputedStyle`, not `target.style`: native scroll progress is produced by a CSS animation and never appears in the inline style.
