---
title: "Limitations and security"
description: "What jth's sandbox and timeout do and do not protect against, and the other limits of the current release."
sidebar:
  order: 10
---

jth is pre-1.0. Read this before running programs you did not write.

## Running a program is unsandboxed by default

`jth run`, `jth repl`, compiled output, the compiler's `run()`,
`createEvaluator()`, and `evalJth()` without a `sandbox` option all allow inline
JS, which has the full access of the process. Turn a
[sandbox](/jth/embedding/#sandboxing) on, or use the CLI's
[`--sandbox`](/jth/cli/#sandbox), for anything untrusted.

## The sandbox restricts operators, not resources

It controls which operators a program may call and rejects inline JS and
`::name`. It runs in your process: there is no memory limit and no CPU limit.

## The timeout does not interrupt a single call

`timeout` (jth-eval) and `timeoutMs` (the compiler's `run`) are checked between
items and between the iterations of `times`, `while` and `until`, so a long
loop is stopped. One operator, host function or piece of inline JS that takes
long blocks the thread until it returns; the run is rejected after that.

To get a hard limit, evaluate in a worker or child process that you can
terminate. The [jth planet](/orrery/#/jth) does this with
[andbox](/andbox/).

## A name that cannot be written

`|𝑥|` is a registered operator that the lexer does not accept in source. Use
`abs`.

## Browsers

The packages that are not Node-only load in a browser from a plain import map.
Browsers have no `AsyncLocalStorage`, so a direct `captureOutput(sink, fn)`
covers only the synchronous part of `fn`. `run({ captureLog: true })` and
`evalJth` are not affected.

## Versions

Under `0.x`, a minor release may change the language. Pin versions and upgrade
the jth packages together.
