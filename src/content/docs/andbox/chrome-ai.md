---
title: "Chrome AI bridge"
description: "@johnhenry/andbox/bridges/chrome-ai: let sandboxed code use Chrome's built-in AI APIs through the page, with consent and token budgets."
sidebar:
  order: 5
---

Chrome's built-in AI APIs (`LanguageModel`, `Summarizer`, `Writer`, `Rewriter`, `Translator`, `LanguageDetector`,
`Proofreader`) exist only in Window contexts: not in Workers, and not in a sandboxed opaque-origin iframe. So sandboxed
code can reach the on-device model only through the page. `@johnhenry/andbox/bridges/chrome-ai` (0.3.0) is a
[bridge](/andbox/bridges/) that does that, with no dependencies.

```js
import { createSandbox } from '@johnhenry/andbox';
import { chromeAI } from '@johnhenry/andbox/bridges/chrome-ai';

const sandbox = await createSandbox({
  bridges: {
    ai: chromeAI({
      apis: ['languageModel', 'summarizer'],          // default: all seven
      budgets: { maxInputTokens: 20_000, maxInputTokensPerCall: 2_000 },
      // consentDialog is your UI: resolve true from an "Allow" button's click handler
      onRequest: (request) => consentDialog(request),
    }),
  },
  defaultTimeoutMs: 120_000, // model calls are slow; a timed-out evaluate() destroys its sessions
});

await sandbox.evaluate(`
  if (await ai.languageModel.availability() === 'unavailable') return null;
  const session = await ai.languageModel.create({
    initialPrompts: [{ role: 'system', content: 'Be brief.' }],
    monitor(m) { m.addEventListener('downloadprogress', (e) => console.log(e.loaded)); },
  });
  let text = '';
  for await (const chunk of session.promptStreaming('Summarize andbox.')) text += chunk;
  console.log(session.contextUsage, '/', session.contextWindow);
  session.destroy();
  return text;
`);
```

## In the sandbox

`ai.languageModel`, `ai.summarizer`, `ai.writer`, `ai.rewriter`, `ai.translator`, `ai.languageDetector` and
`ai.proofreader` mirror the platform constructors: `availability(options)` and `create(options)` (plus `params()` for
`languageModel` where the host has it). `chromeAI({ globals: true })` also installs `LanguageModel`, `Summarizer`, ...
as sandbox globals, so code written for the page runs unchanged. Sessions are handles:

| API | Methods |
|---|---|
| `languageModel` | `prompt`, `promptStreaming`, `append`, `measureContextUsage`, `measureInputUsage`, `clone`, `destroy` |
| `summarizer`, `writer`, `rewriter` | `summarize` / `write` / `rewrite`, their `...Streaming` forms, `measureInputUsage`, `destroy` |
| `translator` | `translate`, `translateStreaming`, `measureInputUsage`, `destroy` |
| `languageDetector` | `detect`, `measureInputUsage`, `destroy` |
| `proofreader` | `proofread`, `measureInputUsage`, `destroy` |

Session attributes such as `contextUsage`, `contextWindow` or `inputQuota` are snapshots, refreshed after each call.

## Options

| Option | Type | Default | Description |
|---|---|---|---|
| `apis` | `ChromeAIApi[]` | all seven (`CHROME_AI_APIS`) | Which APIs to expose. |
| `onRequest` | `(request) => boolean \| Promise<boolean>` | -- | Consent hook for every call; only `true` allows. Without it, calls are not asked about. |
| `budgets` | `{ maxInputTokens?, maxInputTokensPerCall? }` | unlimited | Input-token budgets per sandbox and per call. |
| `limits` | bridge limits | `{ maxHandles: 8, maxStreams: 4 }` | See [Bridges](/andbox/bridges/). |
| `globals` | `boolean` | `false` | Install the constructor names as sandbox globals. |
| `scope` | `object` | `globalThis` | Where the platform constructors are looked up (for tests and polyfills). |

On the host, the platform objects are looked up at call time. An API the browser lacks reports `'unavailable'` and its
`create()` rejects with `NotSupportedError`. A sandbox-side `signal`, `session.destroy()`, a timeout or the sandbox going
away aborts the model call. Gate names are `ai.languageModel.create`, `ai.LanguageModel.prompt`, `ai.Summarizer.summarize`,
and so on, for `policy.capabilities`.

## Consent and the download gesture

`onRequest` sees every call, for example `{ method: 'LanguageModel.prompt', args: ['...'] }`, and can show the prompt,
refuse, or wait. `create()` needs a user gesture when the model is not on disk yet (`availability()` is
`'downloadable'`); the bridge then reports `requiresUserActivation: 'sticky'` and refuses with `NotAllowedError` if the
page has never had activation. Resolve `onRequest` from a click handler. Activation is not consent: a click inside an
`iframe` sandbox also activates its parent page, so decide in `onRequest`, with UI the sandbox cannot draw.

## Token budgets

Before every `prompt`, `promptStreaming`, `append`, `summarize`, `write`, `rewrite`, `translate`, `detect` and
`proofread`, the input is measured with the session's `measureContextUsage()` (or `measureInputUsage()`), and a call
over budget rejects with `QuotaExceededError` before it reaches the model. The tokens `initialPrompts` use count at
`create()`. Output tokens are not counted. With a budget set, an API that cannot measure (the Proofreader spec has no
`measureInputUsage`) rejects instead of running unmetered. `stats().bridges.ai.inputTokens` is the running total.

## Differences from the platform API

- `create()` options and inputs cross by structured clone: images and audio must be cloneable (`Blob`, `ImageBitmap`,
  `ImageData`, `ArrayBuffer`; not `AudioBuffer`). A canvas or image element from an iframe sandbox's document rejects
  with `DataCloneError`, so convert it first.
- There are no events on sessions (`contextoverflow` is not forwarded). `monitor` does work: it is called in the sandbox
  with an `EventTarget` that receives `downloadprogress` events.
- **Tool use** is open-loop: `prompt()` returns `tool-call` content as plain `{ callID, callId, name, arguments }`
  objects, and you send back `tool-response` content. A tool with an `execute` function is refused with
  `NotSupportedError`. `promptStreaming()` chunks are passed through unconverted, so tool calls are bridged only from
  `prompt()`.

## Where it works

The host must be a page where the API is enabled. The package README lists Chrome desktop 138+ for Summarizer,
Translator and LanguageDetector and 148+ for the Prompt API on the web; Writer, Rewriter and Proofreader are origin-trial
or flag only. A page inside a cross-origin iframe needs `allow="language-model; summarizer; ..."` delegated to it.
Example `11-chrome-ai-browser/` in the repo's [`examples/`](https://github.com/johnhenry/andbox/tree/main/examples) is a
working page with a consent prompt.
