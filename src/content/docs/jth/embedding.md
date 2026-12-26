---
title: "Embedding"
description: "Using jth from JavaScript hosts: jth-eval for evaluation with sandboxing, jth-runtime for driving the stack machine directly, jth-html for the HTML DSL."
sidebar:
  order: 5
---

Three layers, from highest to lowest:

| You want to… | Use |
|---|---|
| Evaluate jth source strings, maybe untrusted ones | `@johnhenry/jth-eval` |
| Keep a persistent stack across evaluations | `JthContext` (also jth-eval) |
| Drive the stack machine from JS with no jth syntax | `@johnhenry/jth-runtime` + `@johnhenry/jth-stdlib` |
| Compile jth source to JS text yourself | `@johnhenry/jth-compiler` |
| Generate HTML on the stack | `@johnhenry/jth-html` |

The [JavaScript API](/jth/api/) page lists what each package exports.

## jth-eval: one-shot evaluation

```ts
import { evalJth } from "@johnhenry/jth-eval";

const { value } = await evalJth("1 2 +;");                        // 3
const r = await evalJth("x y +;", { values: { x: 10, y: 20 } });  // 30
```

`evalJth(code, options?)` returns `{ value, stack, output }` — top of stack,
the full stack array, and the output of `peek`/`peek-all`.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `values` | `Record<string, unknown>` | `{}` | Injected as zero-arity operators |
| `operators` | `Record<string, StackOperator>` | `{}` | Custom operators — build with `op(arity)(fn)` from jth-runtime |
| `stack` | `unknown[]` | `[]` | Pre-load the stack |
| `timeout` | `number` | `5000` | Rejects the program after this many ms. Checked between items and loop iterations, so one long call (inline JS, a host function) is not interrupted |
| `sandbox` | `boolean \| "restricted" \| string[]` | `false` | See below |
| `captureOutput` | `boolean` | `true` | Collect what `peek`/`peek-all` print into `result.output` instead of logging it. Inline-JS `console.log` calls are never captured |

Importing `@johnhenry/jth-eval` loads `@johnhenry/jth-stdlib` — the standard
library gets registered in the global registry as a side effect.

## Sandboxing

Four modes, from open to closed:

| `sandbox` value | Meaning |
|-------|---------|
| `false` | Everything: all registered operators, inline JS allowed |
| `"restricted"` | The jth-stdlib operators except `peek`, `peek-all`, `get`, `set`, `drill` and `drillSet` |
| `string[]` | Explicit allowlist of operator names |
| `true` | Bare mode: only your injected `values`/`operators` resolve |

Blocked operators throw `JthRuntimeError` with `code: "OP_NOT_ALLOWED"`;
unknown names throw `code: "UNKNOWN_OPERATOR"`. A blocked operator throws when
execution reaches it, so earlier statements have already run. Definitions made
by the program itself (`:name`) are allowed.

A value that is none of the four, such as `"Restricted"`, throws
`code: "INVALID_SANDBOX"`. A typo never falls back to an unsandboxed run.

`"restricted"` admits only jth-stdlib operators. Operators from other packages,
including jth-html's `h-*`, must be listed:

```ts
import "@johnhenry/jth-html";
import { stdlibOpNames } from "@johnhenry/jth-stdlib";

await evalJth('"a" h-text h-render;', {
  sandbox: [...stdlibOpNames(), "h-text", "h-render"],
});
```

Two rules that surprise people:

- **Inline JS (`((...))`) *and* `::name` value-definitions are both rejected
  at compile time in every sandbox mode** — inline JS would trivially escape
  any operator allowlist; `::name` used to compile to an unconditional
  `globalThis` write and was a real sandbox-bypass vector for exactly that
  reason (closed in a security fix — see the repo's CHANGELOG for #49) until
  `forbidInlineJS` was extended to reject it the same way. Either one rejects
  the whole program before a single statement runs.
- **Dynamic pattern operators (`3+`, `2log`, `***`) are denied in restricted
  mode** — an open-ended name family can't be enumerated into an allowlist.

Don't mistake the sandbox for OS-level isolation: it restricts which
*operators* a program may call. Evaluation still runs in-process with host JS
semantics — no memory limits, and the timeout is only checked between items and
loop iterations: one long call runs to its end, and `evalJth` rejects after it. See [Limitations and security](/jth/limitations/).

## jth-eval: persistent contexts

`JthContext` keeps a stack and a scoped registry alive across `eval()` calls:

```ts
import { JthContext } from "@johnhenry/jth-eval";

const ctx = new JthContext({ timeout: 2000 });
await ctx.eval("1 2 +;");
await ctx.eval("10 *;");
ctx.pop();                                 // 30
ctx.define("pi", 3.14159);                 // named value
ctx.defineOp("add", 2, (a, b) => a + b);   // custom operator
ctx.dispose();                             // further use throws CONTEXT_DISPOSED
```

Also on the context: `push(...)`, `peek()`, `clear()`, `toArray()`, `length`.
Definitions made inside evaluated code (`:name`) go into the context's
`ScopedRegistry` overlay — writes stay local, reads fall back to the global
registry — so contexts don't pollute each other.

### Errors

Errors from the runtime are `JthRuntimeError`s with a `code`:

| `code` | Raised when |
|---|---|
| `OP_NOT_ALLOWED` | The sandbox blocks an operator, inline JS, or `::name` |
| `UNKNOWN_OPERATOR` | A name is not registered |
| `INVALID_SANDBOX` | The `sandbox` option is not a recognised value |
| `STACK_UNDERFLOW` | An operator needs more items than the stack holds (`StackUnderflowError`, with `expected`, `actual`, `operator`) |
| `TYPE_ERROR` | An operator got the wrong kind of value, such as `apply` without a block |
| `ITERATION_LIMIT` | `bend` passed 1,000,000 iterations |
| `CONTEXT_DISPOSED` | A `JthContext` was used after `dispose()` |

A timeout rejects with a plain `Error` (`Evaluation timed out after ...ms`).

## jth-runtime: the machine itself

No jth syntax at this layer. You feed `processN` an array of items:
non-functions are pushed, functions execute against the stack. `op(arity)(fn)`
builds fixed-arity operators; `variadic(fn)` builds whole-stack ones.

```ts
import { Stack, processN, op, registry } from "@johnhenry/jth-runtime";
import "@johnhenry/jth-stdlib"; // registers the standard ops globally

const stack = new Stack();
await processN(stack, [2, 3, registry.resolve("+")]);
stack.peek(); // 5

registry.set("shout", op(1)((s) => [String(s).toUpperCase() + "!"]));
```

`processN` automatically goes async when any operator returns a Promise, and
respects the metadata annotations (`delay`, `persist`, `rewind`, `skip`,
`limit`) from `annotate()`. The `registry` here is the same global registry
compiled jth programs resolve against — anything you `set` becomes callable
from jth source run in the same process.

## jth-html: registered ops plus a JS API

From a `.jth` program, the HTML ops are opt-in via import directive (the
compiler preamble only auto-loads the stdlib):

```jth
::import "@johnhenry/jth-html";
#[ "Hello" h-text ] "h1" h-tag h-render peek;   // <h1>Hello</h1>
```

From JavaScript, `import "@johnhenry/jth-html"` registers the ops as a side
effect (or call `registerHTML()` explicitly), and the package also exports a
direct node-building API — `render`, `createElement`, `createText`,
`createRaw`, `createFragment`, `escapeHtml` — if you want the HTML tree
machinery without the stack. Text and attribute values are HTML-escaped on
render; `h-raw` output is not. The [HTML DSL](/jth/html/) page lists the
operators.

## jth-repl: an embeddable evaluator

Beyond `startRepl()` (the terminal UI), the REPL package exports a minimal
persistent evaluator with less machinery than `JthContext` — no timeouts or
injected operators, just a stack that survives across calls:

```js
import { createEvaluator } from "@johnhenry/jth-repl/evaluator";

const ev = createEvaluator();
await ev.evaluate("10 20 +;");
ev.peek(); // 30
```

**By default this is unsandboxed** — inline JS runs with full access to
`process`, the filesystem, and the network, which is intentional for its
default trusted-input use case (`jth run -c`, the interactive REPL), but
means the default `createEvaluator()` must not be pointed at untrusted
source. For untrusted input, pass a `sandbox` option (`true` | `"restricted"`
| `string[]`, same semantics as `JthContext` above) — this routes evaluation
through `@johnhenry/jth-eval`'s `JthContext` instead of the raw compiler
pipeline:

```js
const ev = createEvaluator({ sandbox: "restricted" });
await ev.evaluate("1 2 +;");         // ok
await ev.evaluate("((s) => {});");   // rejected: OP_NOT_ALLOWED
```

Each `createEvaluator()` instance gets its own isolated operator registry
regardless of sandbox mode — `:name` definitions in one evaluator are never
visible to another in the same process. From the command line, the same
modes are the [`--sandbox` flag](/jth/cli/#sandbox) of `jth run` and
`jth repl`. If you need your own timeout or injected operators, use
`@johnhenry/jth-eval` directly instead.
