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

## The timeout does not stop synchronous code

`timeout` (jth-eval) and `timeoutMs` (the compiler's `run`) reject a program
that is still waiting on a promise when the time is up. A synchronous program,
such as a large `times` loop, blocks the thread until it finishes and then
resolves as if it had been on time.

To get a hard limit, evaluate in a worker or child process that you can
terminate. The [jth planet](/orrery/#/jth) does this with
[andbox](/andbox/).

## Error output

A stack underflow in a program run by the CLI prints a Node stack trace instead
of the one-line form other errors use.

## Names that cannot be written

`..` and `|𝑥|` are registered operators that the lexer does not accept in
source. Use `abs` for `|𝑥|`.

## Browsers

`@johnhenry/jth-runtime` imports Node's `async_hooks`. A plain import map that
points at the published files cannot resolve it; use a bundler with a shim, or
a CDN that supplies one.

## Versions

Under `0.x`, a minor release may change the language. Pin versions and upgrade
the jth packages together.
