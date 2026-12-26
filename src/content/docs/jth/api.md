---
title: "JavaScript API"
description: "The exports of the jth packages: compiler, runtime, eval, types, and the Ollama helpers."
sidebar:
  order: 8
---

This page lists what the packages export. For how to choose between them, see
[Packages](/jth/packages/); for evaluation and sandboxing, see
[Embedding](/jth/embedding/). The CLI package's own functions are on the
[CLI page](/jth/cli/#calling-the-cli-from-javascript).

## jth-compiler

| Export | What it does |
|---|---|
| `lex(source)` | Source to tokens |
| `parse(tokens)` | Tokens to an AST |
| `generate(ast, options?)` | AST to JavaScript |
| `transform(source, options?)` | All three at once |
| `run(source, options?)` | Compile and execute in this process |

Each stage is also a subpath: `@johnhenry/jth-compiler/lexer`, `/parser`,
`/codegen`, `/transform`, and `/run`.

`generate` and `transform` take these options:

| Option | Meaning |
|---|---|
| `preamble` | Set `false` to leave out the imports and `const stack` lines |
| `forbidInlineJS` | Throw `OP_NOT_ALLOWED` for `((...))` and `::name` |
| `resolveImportPath` | Rewrite relative `::import` paths; called with the `.mjs` path |

`run` does not load the standard library, so import it first:

```js
import "@johnhenry/jth-stdlib";
import { run } from "@johnhenry/jth-compiler";

const { value, stack, output } = await run("1 2 + peek;", { captureLog: true });
// value: 3, output: "3", stack: a Stack
```

| `run` option | Default | Meaning |
|---|---|---|
| `registry` | the global registry | Object with `resolve(name)` and `set(name, fn)` |
| `stack` | a new `Stack` | Stack to run against |
| `timeoutMs` | `0` (off) | Reject after this long; checked between items and loop iterations, so one long call is not interrupted |
| `captureLog` | `false` | Collect `peek` output in `output` |
| `forbidInlineJS` | `false` | As above |

`run` executes the program with `new Function`, with the full access of your
process. Use [jth-eval](/jth/embedding/) for code you did not write.

## jth-runtime

### The stack and operators

| Export | What it does |
|---|---|
| `Stack` | `push`, `pop`, `popN`, `peek`, `peekN`, `dup`, `swap`, `clear`, `clone`, `child`, `toArray`, `isEmpty`, `length` |
| `processN(stack, items)` | Push values and call functions, in order |
| `op(arity)(fn)` | Fixed-arity operator; `fn` returns an array of results |
| `variadic(fn)` | Operator that takes the whole stack |
| `annotate`, `delay`, `persist`, `rewind`, `skip`, `limit` | Attach timing annotations that `processN` follows |
| `getMeta(fn)` | An operator's annotations, description, and arity |

`popN` and `pop` throw `StackUnderflowError` when there are too few items.

### The registry

```js
import "@johnhenry/jth-stdlib";
import { registry, op } from "@johnhenry/jth-runtime";

registry.set("shout", op(1)((s) => [String(s).toUpperCase() + "!"]), {
  description: "Uppercase and add !",
});
registry.info("shout");
// { name: "shout", arity: 1, description: "Uppercase and add !" }
registry.remove("shout");
```

| Method | What it does |
|---|---|
| `set(name, fn, doc?)` | Register an operator, optionally with `{ description, arity }` |
| `get(name)` / `resolve(name)` | Look up; `resolve` throws `UNKNOWN_OPERATOR` |
| `has(name)` / `remove(name)` / `clear()` | Test, delete, empty |
| `names()` | Every static operator name |
| `info(name)` / `infos()` | Documentation for one or all static operators |
| `setDynamic(pattern, factory, doc?)` | Register a family of names by regular expression |
| `dynamicPatterns()` / `dynamicInfos()` | List those families and their documentation |

`operatorName(fn)`, `operatorInfo(fn)`, and `nameOperator(fn, name)` work from
the function instead of the name.

### Output

`emit(...args)` prints through the active capture sink, or `console.log` when
there is none. `emitTo(stack, ...args)` prefers the sink of that stack's run,
and `captureOutput(sink, fn)` sends everything emitted inside `fn` to `sink`.
An operator of your own that should show up in `result.output` must use one of
these instead of `console.log`.

The package loads in a browser without a bundler or shim. There, `emit` and
`captureOutput` cover only the synchronous part of a run: in an operator, print
with `emitTo(stack, ...)`.

## jth-eval

Besides [`evalJth` and `JthContext`](/jth/embedding/):

| Export | What it does |
|---|---|
| `buildAllowlist(sandbox)` (from `@johnhenry/jth-eval/eval`) | The `Set` of names a `sandbox` value allows, or `null` for `false` |
| `ScopedRegistry` | A local overlay on the global registry; `new ScopedRegistry({ allowlist })` |

`ScopedRegistry` has `set`, `get`, `resolve`, `has`, `remove`, `setDynamic`,
and `clear`. Writes and `clear` touch only the overlay. The package also has
the subpaths `./context` and `./scoped-registry`.

## jth-types

| Export | What it is |
|---|---|
| `JthError`, `JthLexerError`, `JthParserError`, `JthRuntimeError`, `StackUnderflowError` | Error classes; all carry `line` and `column` |
| `TokenType`, `token()` | Token kinds and constructor |
| `ProgramNode`, `StatementNode`, `NumberLiteral`, `BlockLiteral`, ... | One constructor per AST node type |
| `UNLIMITED` | `-1` |

## jth-ai

Helpers that call a model through [Ollama](https://ollama.com). Install
`ollama` yourself; the package does not declare it.

| Export | Stack effect |
|---|---|
| `createInfer(ollama)(config?)` | messages to the chat response. `config`: `{ model: "qwen3:0.6b", think: false }` by default |
| `conversation(roles?)` | strings to one array of `{ role, content }` messages; roles alternate, `["user", "assistant"]` by default |
| `extractContent` | chat response to its content string |

`infer` takes each message as a separate stack item, and `conversation` pushes
a single array, so spread it in between:

```js
import { Ollama } from "ollama";
import "@johnhenry/jth-stdlib";
import { Stack, processN, registry } from "@johnhenry/jth-runtime";
import { createInfer, conversation, extractContent } from "@johnhenry/jth-ai";

const infer = createInfer(new Ollama());
const stack = new Stack();

await processN(stack, [
  "What is 2+2?",
  conversation(["user"]),
  registry.resolve("..."),
  infer({ model: "qwen3:0.6b" }),
  extractContent,
]);

stack.peek(); // the model's reply
```

Importing jth-ai registers no operator names, so a `.jth` program cannot reach
the network through it.
