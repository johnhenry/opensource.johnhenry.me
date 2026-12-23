---
title: "Choosing"
description: "When to use signalle, when to use dataflow, and when to use css-signals."
sidebar:
  order: 4
---

Three packages here react to change. They solve different problems.

| | [signalle](/signalle/) | [dataflow](/dataflow/) | [css-signals](/css-signals/) |
|---|---|---|---|
| What it is | Signals: values you read, write and subscribe to | A scheduler for a graph of async nodes | Browser state published as CSS custom properties |
| Who holds the values | The signals | Your code; dataflow keeps each run's status and result | CSS custom properties |
| Dependencies | Listed in `computed()`, or tracked by `createEffect()` | Listed per node with `set(id, { deps })` | None: you pick sources such as `pointer()` or `scroll()` |
| Who consumes the change | JavaScript callbacks and DOM bindings | Your `run` and `onChange` functions | Stylesheets |

Use **signalle** when the values live in the same realm as the code that uses
them and you want to update the DOM, a stream or other tabs from them.

Use **dataflow** when the values live elsewhere (a Worker, an iframe, a
server), or when you need cancellation of superseded runs, per-node error and
waiting states, or nodes that run only when asked. signalle has none of these.

Use **css-signals** when the input is live browser state and the consumer is
CSS. It is not a general value store.

They can be combined in one page, and none depends on another.
