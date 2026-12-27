---
title: "Native backends"
description: "Run a model in your own process with aimatey: GGUF files with llama.cpp, or Apple's on-device model."
sidebar:
  order: 48
---

A native backend runs the model in your Node.js process, without a server and
without an API key. It fits into a `Bridge` or a `Router` like every other backend.

## llama.cpp

`@johnhenry/aimatey-native-node-llamacpp` runs GGUF files with
[node-llama-cpp](https://github.com/withcatai/node-llama-cpp).

```bash
npm install @johnhenry/aimatey-core @johnhenry/aimatey-frontend
npm install @johnhenry/aimatey-native-node-llamacpp node-llama-cpp
```

```typescript
import { Bridge } from '@johnhenry/aimatey-core';
import { OpenAIFrontendAdapter, type OpenAIMessage } from '@johnhenry/aimatey-frontend/openai';
import { NodeLlamaCppBackend } from '@johnhenry/aimatey-native-node-llamacpp';

const backend = new NodeLlamaCppBackend({
  modelPath: './models/llama-3.1-8b-instruct.Q4_K_M.gguf',
  contextSize: 8192, // tokens for the conversation and the answer; default 2048
  gpuLayers: 33 // default 0, the CPU alone
});
const bridge = new Bridge(new OpenAIFrontendAdapter(), backend);

const messages: OpenAIMessage[] = [{ role: 'user', content: 'Name a river in Peru.' }];
const first = await bridge.chat({ model: 'local', messages });

// The next request has the whole conversation in it
messages.push(first.choices[0].message);
messages.push({ role: 'user', content: 'How long is it?' });
const second = await bridge.chat({ model: 'local', messages });

await backend.dispose(); // frees the model
```

### Each request has the whole conversation

The backend remembers nothing between requests, as with a provider in the cloud. Send
all messages every time: the system message, the questions and the answers. The
question "How long is it?" alone would reach the model without the river.

The conversation and the answer share `contextSize`. When they do not fit together, the
oldest exchanges are left out. With the default settings, a conversation can have about
1,528 of the 2,048 tokens.
The system message and the last question always stay. If these alone leave no room for
an answer, the request fails with `CONTEXT_LENGTH_EXCEEDED`.

The response then has a `token-limit-exceeded` warning in `metadata.warnings`.
Middleware sees it; the answer in OpenAI's format does not have it.

The model reads the whole conversation again for each request, so a long chat gets
slower. A smaller `contextSize` limits that.

### Length of the answer

`maxTokens` (`max_tokens` in OpenAI's format) has to be a positive integer. 0, a
negative number and `NaN` fail with `INVALID_PARAMETERS`; there is no value for "no
limit". The default is 512. An answer that is cut off has the finish reason `length`.

### Several requests at once

- Requests on one backend take turns, in the order in which they came.
- The first request loads the model. Another one that comes during the load fails with
  `MODEL_LOADING`, which can be retried. Call `await backend.initialize()` before the
  first request to avoid that.
- An abort signal stops a request that runs or waits.

### Upgrading to 0.1.15

:::caution[Security]
Up to 0.1.14, all requests to one backend shared a conversation, so one user could
see what another had written. Upgrade every server that answers for more than one
person. The notice also covers the old packages `ai.matey.native.node-llamacpp` and
`ai.matey` (up to 0.1.1). They get no fix: move to this one. See the advisory
[GHSA-3rq6-g8hj-8j3j](https://github.com/johnhenry/aimatey/security/advisories/GHSA-3rq6-g8hj-8j3j).
:::

When you upgrade:

- Send the whole conversation, if your code sent only the new message.
- Remove a `maxTokens` of 0 or less that meant "no limit".
- Expect other answers: messages now use the chat template of the model.

## Apple's on-device model

`@johnhenry/aimatey-native-apple` uses the model of Apple Intelligence. It needs
a Mac with Apple Silicon, macOS 26 or later with Apple Intelligence turned on, and
Swift 6 from a current Xcode or its command line tools: the install step builds a
Swift program. See [Apple Foundation Models](/apple-foundation-models/).

```bash
npm install @johnhenry/aimatey-native-apple @johnhenry/apple-foundation-models
```

```typescript
import { AppleBackend } from '@johnhenry/aimatey-native-apple';

const backend = new AppleBackend({ maximumResponseTokens: 2048 });
await backend.initialize(); // fails if this is not macOS or the library is missing
```

`initialize()` does not try the model. If Apple Intelligence is turned off, the first
request fails.

An abort signal ends a request or a stream at once for you, but there is no way to
stop the model: it may finish its answer in the background. Tools are not supported.

When a deadline passes, for example of `AbortSignal.timeout()`, the code is `PROVIDER_TIMEOUT`, and
retries and fallbacks work. A request fails without a retry when the Mac does not have the model, for
example because Apple Intelligence is off. Before 0.2.2, the deadline was `STREAM_CANCELLED`, and
`execute()` marked the missing model as an error to retry.

## See Also

- [Router](/aimatey/api/router), to fall back to a provider in the cloud
- [All packages](/aimatey/api/all-packages)
