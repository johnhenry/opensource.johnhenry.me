---
title: "Recipes"
description: "patchbay recipes: save and restore the view, hide off-screen nodes with visibleRect(), a minimap with boundsOf() and centerOn(), and window-algebra windows on the canvas."
sidebar:
  order: 4
---

These assume the `stage` and `world` elements of the [quick start](/patchbay/#quick-start) and a list of your own `nodes`,
each with `x`, `y`, `width`, `height` in world units and an element `el`.

## Save and restore the view

The viewport's state is three numbers, and `createViewport()` takes them back.

```js
import { createViewport } from "@johnhenry/patchbay";

const saved = JSON.parse(localStorage.getItem("board-view") ?? "null");
const viewport = createViewport(saved ?? {});
viewport.subscribe((state) => localStorage.setItem("board-view", JSON.stringify(state)));
```

## Hide what is off screen

```js
function cull() {
  const view = viewport.visibleRect({ width: stage.clientWidth, height: stage.clientHeight });
  for (const node of nodes) {
    node.el.hidden =
      node.x > view.x + view.width || node.x + node.width < view.x ||
      node.y > view.y + view.height || node.y + node.height < view.y;
  }
}
viewport.subscribe(cull);
cull();
```

A hidden element has an empty client rect. If you draw wires to culled nodes, `resolve` their ports from your node data,
not with `anchorOf()`.

## A minimap

An `<svg id="minimap" width="200" height="140">` outside the stage:

```js
import { boundsOf } from "@johnhenry/patchbay";

const map = document.querySelector("#minimap");
const size = () => ({ width: stage.clientWidth, height: stage.clientHeight });

function drawMinimap() {
  const view = viewport.visibleRect(size());
  const all = boundsOf([...nodes, view]);
  map.setAttribute("viewBox", `${all.x} ${all.y} ${all.width} ${all.height}`);
  map.replaceChildren(
    ...[...nodes, view].map((r) => {
      const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      for (const key of ["x", "y", "width", "height"]) rect.setAttribute(key, r[key]);
      rect.setAttribute("fill", r === view ? "none" : "currentColor");
      rect.setAttribute("stroke", "currentColor");
      rect.setAttribute("vector-effect", "non-scaling-stroke");
      return rect;
    }),
  );
}

map.addEventListener("click", (event) => {
  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(map.getScreenCTM().inverse());
  viewport.centerOn(point, size());
});
viewport.subscribe(drawMinimap);
drawMinimap(); // and again after nodes move
```

## Windows on the canvas

[window-algebra](/window-algebra/)'s renderer and input adapter take patchbay's `coordinates`, so windows drag and resize
1:1 at any zoom. Put the window root inside the world element (`<div id="windows"></div>` in `#world`).

```js
import { createViewport, attachViewport } from "@johnhenry/patchbay";
import { createWindowManager, createState, THEME_CSS, RULES_CSS } from "@johnhenry/window-algebra";
import { createDomRenderer, attachInput, htmlSurface } from "@johnhenry/window-algebra/browser";

const style = document.createElement("style");
style.textContent = `${THEME_CSS}\n${RULES_CSS}`;
document.head.append(style);

const viewport = createViewport();
const { coordinates } = attachViewport(viewport, { container: stage, world });

const note = document.createElement("div");
note.textContent = "A window on the canvas";
const surfaces = { note: htmlSurface(note) };

const root = document.querySelector("#windows");
const renderer = createDomRenderer({ root, surfaceFor: (id) => surfaces[id], chrome: { buttons: [] }, coordinates }); // chrome: a title bar
const wm = createWindowManager({ state: createState({ config: { bounds: "none" } }), renderer });
attachInput({ root, wm, coordinates });

wm.create({ id: "note", title: "Note", mode: "floating", placement: { x: 40, y: 40, width: 260, height: 160 } });
wm.render();
```

The [Patchbay Notebook](/orrery/#/notebook) demo uses this pairing.
