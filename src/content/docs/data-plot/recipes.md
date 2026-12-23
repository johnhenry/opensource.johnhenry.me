---
title: "Recipes"
description: "Bars, heatmap, Gantt, error bars, dumbbell, waffle, sparkline, and Chernoff faces, each as HTML and CSS."
sidebar:
  order: 6
---

There are no chart types: each of these is a mark that CSS sizes. Every
example needs the script and stylesheet from [Install](/data-plot/#install).
A complete page:

```html
<!doctype html>
<meta charset="utf-8" />
<script type="module" src="https://cdn.jsdelivr.net/npm/@johnhenry/data-plot/src/global.mjs"></script>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@johnhenry/data-plot/src/index.css" />
<style>
  data-plot > plot-marks > .bar {
    bottom: 0;
    translate: -50% 0;
    block-size: calc(var(--y) * 100%);
    inline-size: calc(var(--bandwidth) * 100%);
    background: var(--color, steelblue);
  }
</style>

<data-plot y-domain="0 auto" aria-label="Cups of coffee per day, Monday to Wednesday">
  <datalist>
    <option label="Mon" value="3"></option>
    <option label="Tue" value="5"></option>
    <option label="Wed" value="2"></option>
  </datalist>
  <plot-axis scale="y" grid ticks="3"></plot-axis>
  <plot-axis scale="x"></plot-axis>
  <plot-marks x="label" y="value" key="label">
    <template><div class="bar" title="{label}: {value}"></div></template>
  </plot-marks>
</data-plot>
```

The library's [`demo/examples/`](https://github.com/johnhenry/data-plot/tree/main/demo/examples)
has longer versions of these.

## Heatmap

A cell is one band wide and one band tall:

```css
data-plot > plot-marks > .cell {
  inline-size: calc(var(--bandwidth) * 100%);
  block-size: calc(var(--bandheight) * 100%);
  background: var(--color);
}
```

```html
<data-plot column-field="month" value-field="mm">
  <table>
    <thead><tr><th>city</th><th>Jan</th><th>Jul</th></tr></thead>
    <tbody>
      <tr><th>Rome</th><td>67</td><td>15</td></tr>
      <tr><th>Bergen</th><td>250</td><td>140</td></tr>
    </tbody>
  </table>
  <plot-axis scale="x"></plot-axis>
  <plot-axis scale="y"></plot-axis>
  <plot-marks x="month" y="city" color="mm">
    <template><div class="cell" title="{city}, {month}: {mm} mm"></div></template>
  </plot-marks>
  <plot-legend label="mm"></plot-legend>
</data-plot>
```

## Gantt

`x2` makes a range, and the default CSS stretches the mark from `x` to `x2`.
Give it a height:

```css
.task {
  block-size: calc(var(--bandheight) * 100%);
  background: var(--color);
}
```

```html
<data-plot x-domain="0 auto" aria-label="Project plan: research, then build">
  <datalist>
    <option label="Research" data-team="Design" data-start="0" data-end="3"></option>
    <option label="Build" data-team="Engineering" data-start="3" data-end="9"></option>
  </datalist>
  <plot-axis scale="x" label="Week" grid></plot-axis>
  <plot-axis scale="y"></plot-axis>
  <plot-marks x="start" x2="end" y="label" color="team" key="label">
    <template><div class="task" title="{label}: weeks {start} to {end}"></div></template>
  </plot-marks>
</data-plot>
```

## Error bars

`y2` is the same, vertically. Layer the interval under the mean:

```css
.whisker { inline-size: 2px; background: currentColor; }
.mean { inline-size: 10px; block-size: 10px; border-radius: 50%; background: currentColor; }
```

```html
<data-plot>
  <table>
    <thead><tr><th>condition</th><th>mean</th><th>low</th><th>high</th></tr></thead>
    <tbody>
      <tr><td>Control</td><td>310</td><td>290</td><td>332</td></tr>
      <tr><td>Coffee</td><td>276</td><td>251</td><td>298</td></tr>
    </tbody>
  </table>
  <plot-axis scale="y" label="ms" grid></plot-axis>
  <plot-axis scale="x"></plot-axis>
  <plot-marks x="condition" y="low" y2="high"><template><span class="whisker"></span></template></plot-marks>
  <plot-marks x="condition" y="mean"><template><span class="mean" title="{condition}: {mean} ms"></span></template></plot-marks>
</data-plot>
```

## Dumbbell

Three layers on one scale: a line from before to after, and a dot at each end.

```css
.span { block-size: 3px; background: gray; }
.before, .after { inline-size: 12px; block-size: 12px; border-radius: 50%; }
.before { background: #9498a0; }
.after { background: #4269d0; }
```

```html
<data-plot x-domain="0 auto">
  <table>
    <thead><tr><th>city</th><th>2015</th><th>2025</th></tr></thead>
    <tbody>
      <tr><td>Paris</td><td>3</td><td>11</td></tr>
      <tr><td>Oslo</td><td>8</td><td>6</td></tr>
    </tbody>
  </table>
  <plot-axis scale="x" label="% of trips" grid></plot-axis>
  <plot-axis scale="y"></plot-axis>
  <plot-marks x="2015" x2="2025" y="city"><template><span class="span"></span></template></plot-marks>
  <plot-marks x="2015" y="city"><template><span class="before" title="{city} 2015: {2015}%"></span></template></plot-marks>
  <plot-marks x="2025" y="city"><template><span class="after" title="{city} 2025: {2025}%"></span></template></plot-marks>
</data-plot>
```

## Waffle

`repeat` stamps a row once per unit. No `<data-plot>` is needed; a CSS grid
lays the squares out:

```css
.waffle { display: grid; grid-template-columns: repeat(10, 18px); gap: 3px; }
.waffle .square { block-size: 18px; background: var(--color); }
```

```html
<table id="answers">
  <thead><tr><th>answer</th><th>count</th></tr></thead>
  <tbody>
    <tr><td>Yes</td><td>54</td></tr>
    <tr><td>Maybe</td><td>27</td></tr>
    <tr><td>No</td><td>19</td></tr>
  </tbody>
</table>
<plot-marks class="waffle" src="#answers" repeat="count" color="answer">
  <template><span class="square" title="{answer}"></span></template>
</plot-marks>
```

## Sparkline

A plot the size of a word, with no axes. Its label says what it shows:

```css
data-plot.spark {
  display: inline-block;
  vertical-align: middle;
  inline-size: 6em;
  --plot-height: 1.2em;
  --plot-margin: 3px;
}
```

```html
<p>
  Visitors rose
  <data-plot class="spark" aria-label="rising from 120 to 190">
    <datalist><option label="1" value="120"></option><option label="2" value="140"></option><option label="3" value="190"></option></datalist>
    <plot-line x="label" y="value"></plot-line>
  </data-plot>
  all week.
</p>
```

## Chernoff faces

`:attr` maps a field onto a face's feature, scaled 0–1 across the data. Load
`chernoff-face/index.css` for the filled look.

```css
data-plot { --plot-margin: 36px 36px 40px 56px; }
data-plot chernoff-face { inline-size: 40px; block-size: 40px; }
```

```html
<table id="teams">
  <thead><tr><th>team</th><th>revenue</th><th>growth</th><th>risk</th><th>morale</th></tr></thead>
  <tbody>
    <tr><td>Atlas</td><td>120</td><td>4</td><td>0.2</td><td>8</td></tr>
    <tr><td>Beacon</td><td>80</td><td>12</td><td>0.6</td><td>6</td></tr>
    <tr><td>Cobalt</td><td>200</td><td>-3</td><td>0.4</td><td>4</td></tr>
  </tbody>
</table>
<data-plot src="#teams">
  <plot-axis scale="x" label="Revenue" grid></plot-axis>
  <plot-axis scale="y" label="Growth %" grid></plot-axis>
  <plot-marks x="revenue" y="growth" key="team">
    <template>
      <chernoff-face :smile="morale" :brow-slant="risk" aria-label="{team}"></chernoff-face>
    </template>
  </plot-marks>
</data-plot>
```
