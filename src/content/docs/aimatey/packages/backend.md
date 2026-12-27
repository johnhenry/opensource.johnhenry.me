---
title: "@johnhenry/aimatey-backend"
description: "Guide to the backend adapters in @johnhenry/aimatey-backend: execute requests against cloud and local AI providers."
sidebar:
  order: 43
---

Backend adapters connect to AI provider APIs. Switch providers without changing your application code - just swap the backend adapter.

## Installation

```bash
npm install @johnhenry/aimatey-backend
```

## Overview

Backend adapters translate aimatey's Intermediate Representation (IR) into provider-specific API calls. This allows you to switch AI providers without changing your application code.

**Supported Providers (30):**
- OpenAI (GPT-6 Astra, GPT-5.6 family)
- Anthropic (Claude Fable 5.2, Opus 5.6, Sonnet 5.6, Haiku 5.5)
- Google (Gemini)
- Groq (Llama 3, Mixtral)
- DeepSeek (V3, Chat)
- Ollama (Local models)
- Cohere, Mistral, Perplexity, Together AI, and more!

## Quick Start

```typescript
import { Bridge } from '@johnhenry/aimatey-core';
import { OpenAIFrontendAdapter } from '@johnhenry/aimatey-frontend/openai';
import { AnthropicBackendAdapter } from '@johnhenry/aimatey-backend/anthropic';

const bridge = new Bridge(
  new OpenAIFrontendAdapter(),
  new AnthropicBackendAdapter({
    apiKey: process.env.ANTHROPIC_API_KEY
  })
);

// Write in OpenAI format, execute with Claude
const response = await bridge.chat({
  model: 'gpt-4',
  messages: [{ role: 'user', content: 'Hello!' }]
});
```

## OpenAI Backend

Use OpenAI's GPT models.

### Installation

```typescript
import { OpenAIBackendAdapter } from '@johnhenry/aimatey-backend/openai';
```

### Configuration

```typescript
const backend = new OpenAIBackendAdapter({
  apiKey: process.env.OPENAI_API_KEY,   // Required
  baseURL: 'https://api.openai.com/v1', // Optional
  timeout: 60000,                       // Optional (default: 30000)
  defaultModel: 'gpt-6-astra',          // Optional
  headers: { 'OpenAI-Organization': 'org-xxx' }, // Optional; there is no `organization` field
});
```

All backend adapters take the same [`BackendAdapterConfig`](https://github.com/johnhenry/aimatey/blob/main/packages/aimatey-types/src/adapters.ts):
`apiKey` (required), `baseURL`, `timeout`, `maxRetries`, `debug`, `headers`,
`custom`, `browserMode`, `defaultModel`, `models`. Provider-specific options that
are not in that list go in `custom` or `headers`.

### Available Models

`DEFAULT_OPENAI_MODELS` ships this catalog (`@johnhenry/aimatey-backend`'s `shared.ts`, refreshed 2026-09-11):

- **GPT-6 Astra**: `gpt-6-astra` (flagship, supersedes the GPT-5.6 family)
- **GPT-5.6 Sol**: `gpt-5.6-sol`
- **GPT-5.6 Terra**: `gpt-5.6-terra`
- **GPT-5.6 Luna**: `gpt-5.6-luna` (fast, low-cost tier)

### Features

- ✅ Chat completions
- ✅ Streaming
- ✅ Function calling
- ✅ Vision
- ✅ JSON mode
- ✅ Seed for reproducibility

Pricing changes often enough that a static table here goes stale fast (this
page's previous one did) — check [OpenAI's own pricing page](https://openai.com/api/pricing/)
for current per-model rates, or call [`backend.estimateCost(request)`](#cost-estimates).

## Anthropic Backend

Use Anthropic's Claude models.

### Installation

```typescript
import { AnthropicBackendAdapter } from '@johnhenry/aimatey-backend/anthropic';
```

### Configuration

```typescript
const backend = new AnthropicBackendAdapter({
  apiKey: process.env.ANTHROPIC_API_KEY, // Required
  baseURL: 'https://api.anthropic.com', // Optional
  timeout: 60000 // Optional
});
```

### Available Models

`listModels()` asks Anthropic's models API. If that fails, it returns the built-in
list, `DEFAULT_ANTHROPIC_MODELS`:

- **Claude Fable**: `claude-fable-5-2`, `claude-fable-5-1`, `claude-fable-5`
- **Claude Opus**: `claude-opus-5-6`, `claude-opus-5-5`, `claude-opus-5`, `claude-opus-4-8`, `claude-opus-4-5-20251101`
- **Claude Sonnet**: `claude-sonnet-5-6`, `claude-sonnet-5-5`, `claude-sonnet-5`
- **Claude Haiku**: `claude-haiku-5-5`, `claude-haiku-4-5-20251001`

`claude-haiku-4-5-20251001` is used when neither the request nor `defaultModel`
names a model.

The newer Claude models reject `temperature`, `top_p` and `top_k`. The adapter
leaves them out for those models and adds a warning to the response.

### Thinking

The answers of Claude can have thinking, which the API wants back in the next request. The adapter keeps it in `metadata.anthropic` of the message, so keep the whole message in a history, not only its text. Set it up with `parameters.custom.thinking`, or `thinking` in a request of the Anthropic format.

On newer models, thinking is [bound to what came before it](https://platform.claude.com/docs/en/build-with-claude/preserved-thinking/prefix-checks): the system prompt, the tools and all earlier messages. The API can answer 400 when any of it changed. So the adapter records what each answer was made with, and leaves out thinking that no longer fits, with a `content-redacted` warning. Claude goes on without that reasoning, which can cost quality and output tokens, and the prompt cache starts anew. To avoid it:

- Keep the system prompt and the tools the same in a conversation. A `systemPrompt` function with the time in it changes them each time, so thinking is never sent back.
- Limit a history rarely and in large steps. When `historyLimit` of `createChat()` or `maxHistorySize` of the history middleware is reached, each new turn cuts again.

A client of the Anthropic format keeps its own history. Its thinking is sent as it is, and it gets the error of the API when it changed something. The one exception is a system message after the start: the adapter moves it to `system`, so the thinking before it is left out.

The PII, sanitizing and transform middleware do not look at thinking. It can repeat a text that they removed, also in the encrypted part, which nobody but Claude can read. To be sure, delete `metadata.anthropic` of the messages after such a text.

All of this goes for Claude on AWS Bedrock too, since `aimatey-backend` 0.19.0, and a conversation can go on with the other of the two backends. Before, the Bedrock backend dropped the thinking, so in a tool loop Claude lost the reasoning behind its call. The reasoning of other models on Bedrock is not kept.

:::caution[Bedrock requests that can fail since `aimatey-backend` 0.19.0]
The Bedrock backend now sends `parameters.custom.thinking`, or the `thinking` of an Anthropic client. Before, it left the setting out with a warning. A request fails when the model refuses the setting, for example `type: 'enabled'` for a model that only has `adaptive`. It can also fail with an application inference profile of a model other than Claude: its ARN does not say which model it is, so the setting is sent. Leave the setting out there.

The same goes for the effort, since 0.20.0; see below.
:::

### Effort on Bedrock

The Bedrock backend sends `output_config.effort` of an Anthropic client to Claude, since `aimatey-backend` 0.20.0. Other models do not get it, with a warning. A JSON schema in `output_config.format` goes into the prompt, as before, and other fields are not sent; each has a warning.

**A request that worked before can fail now**, as Bedrock got no effort earlier: when the model refuses the effort, for example `max` for a model without it, and with an application inference profile of a model other than Claude. Leave the effort out there.

### Citations

When Claude [cites your documents](https://platform.claude.com/docs/en/build-with-claude/citations), a client of the Anthropic format gets the citations from this backend, in streams too, since `aimatey-backend` 0.19.0 and `aimatey-frontend` 0.12.0. They go back to Claude when the client sends the answer with the next request. Before, the answer came without them. Clients of other formats get only the text.

In the IR they are in `providerMetadata.anthropic.citations` of a text block, so the content of such an answer is a list, also when it has only one text. In a stream they are in `metadata` chunks. An answer that went through [`transformText`](/aimatey/api/bridge) has none, as they quote the text from before.

### Prompt caching

The adapter sends the marks for [prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching). A client of the Anthropic format writes `cache_control` as for the API: on a block, a tool, or the whole request. In the IR the marks are at these places:

| Mark on | In the IR |
|---------|-----------|
| A block of a message, of the system message, or of a tool's result | `providerMetadata: { anthropic: { cache_control } }` |
| A tool | `metadata: { anthropic: { cache_control } }` |
| The whole request | `parameters.custom.cache_control` |

```typescript
import type { IRMessage } from '@johnhenry/aimatey-types';

const book = '...'; // A long text that stays the same
const messages: IRMessage[] = [
  {
    role: 'system',
    content: [
      { type: 'text', text: 'Answer from this book.' },
      {
        type: 'text',
        text: book,
        providerMetadata: { anthropic: { cache_control: { type: 'ephemeral' } } },
      },
    ],
  },
  { role: 'user', content: 'Who is the narrator?' },
];
```

`usage.details` has the input that Claude read from the cache (`cache_read_input_tokens`) and wrote to it (`cache_creation_input_tokens`). When both are 0, nothing was cached. Gemini and the backends with OpenAI's format have them too, when the provider names them; before `aimatey-backend` 0.17.0 only Anthropic had. The [cost tracking middleware](/aimatey/api/middleware) uses them. The OpenAI, Mistral and Gemini frontends give a client these numbers in the field of their format, such as `prompt_tokens_details.cached_tokens` (Mistral and Gemini clients only what was read), and the totals of `createChat()` and `runTools()` add them up.

The adapter adds no marks, and does not count them: the API limits their number. When it has to leave out a mark, or to move it, there is a `parameter-unsupported` warning. Other backends than Bedrock ignore the marks.

AWS Bedrock gets the marks as `cachePoint` blocks, for Claude 4 and later and for Amazon Nova Micro, Lite and Pro, since `aimatey-backend` 0.18.0. A mark that cannot be sent gives a warning. `usage.promptTokens` of this backend then has all input, as below.

Before `aimatey-backend` 0.15.0, the marks were dropped without a warning.

:::caution[`usage.promptTokens` is higher with the cache]
Since `aimatey-backend` 0.15.0 it is all input, also what was read from the cache or written to it. Before, it was only the `input_tokens` of the API, which leaves out both. Check your own cost calculations and limits. A client of the Anthropic format still gets the numbers as the API counts them.
:::

### System messages

All system messages of a conversation are sent. Before `aimatey-backend` 0.15.0, only the first one was, without a warning.

### Features

- ✅ Chat completions
- ✅ Streaming
- ✅ Tool use
- ✅ Prompt caching
- ✅ Vision
- ✅ 1M-token context window (Haiku 4.5 and Opus 4.5: 200K)
- ✅ System prompts

Check [Anthropic's own pricing page](https://www.anthropic.com/pricing) for
current per-model rates, or call [`backend.estimateCost(request)`](#cost-estimates).

## Google Gemini Backend

Use Google's Gemini models.

### Installation

```typescript
import { GeminiBackendAdapter } from '@johnhenry/aimatey-backend/gemini';
```

### Configuration

```typescript
const backend = new GeminiBackendAdapter({
  apiKey: process.env.GEMINI_API_KEY, // Required
  baseURL: 'https://generativelanguage.googleapis.com', // Optional
});
```

### Available Models

The adapter's built-in model list is `gemini-3.6-flash` (the default),
`gemini-3.5-flash-lite`, `gemini-3.5-flash`, `gemini-2.5-flash`,
`gemini-2.5-pro` and `gemini-3.1-pro`.

The API key goes in the `x-goog-api-key` header, not in the URL. If `baseURL` is
your own proxy, it has to forward that header.

### Features

- ✅ Chat completions
- ✅ Streaming
- ✅ Function calling
- ✅ Native multi-modal (vision, audio)

## Groq Backend

Use Groq's ultra-fast inference.

### Installation

```typescript
import { GroqBackendAdapter } from '@johnhenry/aimatey-backend/groq';
```

### Configuration

```typescript
const backend = new GroqBackendAdapter({
  apiKey: process.env.GROQ_API_KEY // Required
});
```

### Available Models

`llama-3.1-8b-instant` is the default. Set another with `defaultModel`; see
[Groq's model list](https://console.groq.com/docs/models).

### Features

- ✅ Chat completions
- ✅ Streaming
- ✅ **Ultra-fast** (500+ tokens/sec)
- ⚠️ Limited tool support

### Pricing

**Free tier available!** Very cost-effective for high-throughput use cases.

## DeepSeek Backend

Use DeepSeek's cost-effective models.

### Installation

```typescript
import { DeepSeekBackendAdapter } from '@johnhenry/aimatey-backend/deepseek';
```

### Configuration

```typescript
const backend = new DeepSeekBackendAdapter({
  apiKey: process.env.DEEPSEEK_API_KEY // Required
});
```

### Available Models

`deepseek-v4-flash` is the default. Set another with `defaultModel`.

### Features

- ✅ Chat completions
- ✅ Streaming
- ✅ Competitive quality
- ✅ **Very low cost**

## Ollama Backend

Use local open-source models.

### Installation

```typescript
import { OllamaBackendAdapter } from '@johnhenry/aimatey-backend/ollama';
```

### Configuration

```typescript
const backend = new OllamaBackendAdapter({
  baseURL: 'http://localhost:11434', // Optional (default)
  timeout: 120000 // Optional (2 min for local inference)
});
```

### Available Models

Any model supported by Ollama:
- **Llama 3.2**: `llama3.2`, `llama3.2:70b`
- **Mistral**: `mistral`, `mistral-nemo`
- **Qwen**: `qwen2.5:72b`
- **Gemma**: `gemma2`
- **Phi**: `phi3`

### Features

- ✅ Chat completions
- ✅ Streaming
- ✅ **100% local** (no API costs)
- ✅ Privacy (data never leaves your machine)
- ⚠️ Slower than cloud providers
- ⚠️ Limited tool support (model-dependent)

### Setup

1. Install Ollama: https://ollama.ai
2. Pull a model: `ollama pull llama3.2`
3. Use with aimatey:

```typescript
const bridge = new Bridge(
  new OpenAIFrontendAdapter(),
  new OllamaBackendAdapter({})
);

const response = await bridge.chat({
  model: 'llama3.2',
  messages: [{ role: 'user', content: 'Hello!' }]
});
```

## More Providers

### Cohere

```typescript
import { CohereBackendAdapter } from '@johnhenry/aimatey-backend/cohere';

const backend = new CohereBackendAdapter({
  apiKey: process.env.COHERE_API_KEY
});
```

**Built-in model list:** `command-a-03-2025`, `command-r-plus-08-2024`, `command-r-08-2024`, `command-r7b`

### Mistral

```typescript
import { MistralBackendAdapter } from '@johnhenry/aimatey-backend/mistral';

const backend = new MistralBackendAdapter({
  apiKey: process.env.MISTRAL_API_KEY
});
```

**Models:** `mistral-large-latest`, `mistral-medium-latest`, `mistral-small-latest`

### Replicate

```typescript
import { ReplicateBackendAdapter } from '@johnhenry/aimatey-backend/replicate';

const backend = new ReplicateBackendAdapter({
  apiKey: process.env.REPLICATE_API_TOKEN,
  maxWaitMs: 5 * 60_000, // Default: 60_000
});
```

The adapter creates a prediction and polls it until it has ended. After `maxWaitMs` the
request fails and the prediction is canceled. A model that is not warm is started first,
which can take minutes. If it is still starting when the time is up, the error is
`MODEL_LOADING`. That error does not open the circuit breaker of a router. So with a model that
never starts, each request waits the full `maxWaitMs` before the router tries the next backend.
Before `aimatey-backend` 0.14.0, the time was always one minute.

### Perplexity

```typescript
import { PerplexityBackendAdapter } from '@johnhenry/aimatey-backend/perplexity';

const backend = new PerplexityBackendAdapter({
  apiKey: process.env.PERPLEXITY_API_KEY
});
```

**Default model:** `sonar`

### Together AI

```typescript
import { TogetherAIBackendAdapter } from '@johnhenry/aimatey-backend/together-ai';

const backend = new TogetherAIBackendAdapter({
  apiKey: process.env.TOGETHER_API_KEY
});
```

**Models:** Wide selection of open-source models

## Cost Estimates

`backend.estimateCost(request)` gives US dollars for the input and the expected
output, or `null` when the price of the model is not known. Ollama gives 0.
`overrideModelPricing()` from `@johnhenry/aimatey-utils` sets the price of a
model. If a class of yours extends `OpenAIBackendAdapter` for another provider, set
the prices that way or give the class its own `estimateCost()`.

## Images and Files

A message can have images, documents, audio and video. When a provider does not take one, the
model gets a note in its place, such as `[Document: a.pdf (application/pdf)]`, and the response
has a `content-type-unsupported` warning in `metadata.warnings`. In a stream the warning is in
the `start` chunk.

| Backend | Sends |
|---------|-------|
| Anthropic | Images, documents |
| Gemini | Images, documents, audio and video, as base64 |
| OpenAI, and those built on it, such as DeepSeek, Groq, LM Studio and NVIDIA | Images; MP3 and WAV audio as base64 |
| AWS Bedrock | PNG, JPEG, GIF and WebP images as base64 |
| Ollama | PNG, JPEG and WebP images as base64, for models with vision |
| Mistral, AI21, Hugging Face, Replicate | None |
| The other chat backends | Images |

This is what the adapter sends. Whether the model takes it depends on the model.

A `data:` URL in a request, as OpenAI clients use for images, counts as base64. Before
`aimatey-frontend` 0.9.0 it was a URL, which Gemini and Bedrock got only as a note, and which
Anthropic refuses. Before `aimatey-backend` 0.15.0, Bedrock got every image as PNG.

With a `baseURL` of its own, the OpenAI backend sends other audio formats too, as some servers take
them. Before `aimatey-backend` 0.16.0, MP3 went out under the name `mpeg`, which OpenAI refuses.

The result of a tool can have images and documents too. The Anthropic backend sends them,
and AWS Bedrock the images, to Claude and Amazon Nova; the others write a note. Before
`aimatey-backend` 0.18.0, only Anthropic did, and Ollama got no images at all. `toolResultText()` from `@johnhenry/aimatey-utils` gives the text of a
result.

Before `aimatey-core` 0.12.0, a bridge refused messages with documents, audio or video. Before
`aimatey-backend` 0.14.0, some backends left out what they do not send without a warning, or wrote
it into the prompt as JSON.

## Fields of One Provider

Some fields of OpenAI and Anthropic requests have no place in the IR. When such a client reaches the
backend of the same provider, these fields go with the request:

| Client and backend | Fields |
|--------------------|--------|
| OpenAI | `metadata`, `parallel_tool_calls`, `prompt_cache_key`, `prompt_cache_retention`, `reasoning_effort`, `safety_identifier`, `service_tier`, `store`, `verbosity`, `strict` of a tool, `detail` of an image |
| Anthropic | `disable_parallel_tool_use`, `inference_geo`, `output_config`, `service_tier`, `metadata.user_id`, `strict` of a tool, and the tools that Anthropic defines and your client runs: bash, the text editor, memory, computer and browser use |

AWS Bedrock gets only the [effort](#effort-on-bedrock) of these, for Claude.

A field that does not reach the provider has a warning in `metadata.warnings` of the IR response, for
example `n` and `logprobs`. So do the tools that Anthropic runs itself, such as web search.

The backends send these fields only to the address of the provider; the regional hosts of OpenAI, such
as `eu.api.openai.com`, count too. For a proxy to that provider, set `clientFields`:

```typescript
const backend = new OpenAIBackendAdapter({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: 'https://my-proxy.example.com/v1',
  clientFields: true,
});
```

Before `aimatey-backend` 0.18.0 and `aimatey-frontend` 0.11.0, these fields were left out without a
warning, and the tools that Anthropic defines were sent as ordinary tools with only a name.

## The Model in an Answer

An answer names the model that the server reports. If it reports none, as AWS Bedrock, Cohere, Replicate and some
servers with the API of OpenAI, the client gets the model that was asked for: the one of the request, after a router
may have changed it, or the default of the backend. This is so for all chat backends since `aimatey-backend` 0.20.1,
and for the three named since 0.20.0. For an ARN of Bedrock it is only the last part, without
the number of your account. Before, it was the name of the adapter, such as `aws-bedrock-backend`; check code that
compares it, for example for costs.

In the IR, this is `metadata.provenance.requestedModel`. `servedModel` is only what the server reported, so it is
empty then. `resolveModelName(provenance)` from `@johnhenry/aimatey-types` reads both.

## When a Request Fails

`chat()` throws an error with the code of the status that the provider sent; see
[Errors](/aimatey/api/errors). When there is no answer, the backends throw:

| What happened | Code | Class | `isRetryable` |
|---------------|------|-------|---------------|
| The provider cannot be reached, or the connection breaks in the answer | `NETWORK_ERROR` | `NetworkError` | `true` |
| A deadline passed, for example of `AbortSignal.timeout()` | `PROVIDER_TIMEOUT` | `ProviderError` | `true` |
| You cancelled the request | `STREAM_CANCELLED` | `StreamError` | `false` |
| `baseURL` is not a URL | `NETWORK_ERROR` | `AdapterError` | `false` |

Two exceptions: when a deadline passes while Ollama still loads the model, the code is
`MODEL_LOADING`, and before `aimatey-backend` 0.18.0 AWS Bedrock had `PROVIDER_ERROR` for a `baseURL` that is not
a URL. An address
without `http://`, such as `localhost:1234`, counts as a provider that cannot be reached.

:::caution[Before `aimatey-backend` 0.17.0]
All of these were a `ProviderError` with `PROVIDER_ERROR` and `isRetryable: true`; only some
backends had a `NetworkError` for a provider that cannot be reached. A check with
`instanceof ProviderError` no longer finds a broken connection or a cancelled request.
:::

## When a Stream Fails

A stream ends with one `done` chunk or one `error` chunk. `chunk.error.code` is an
[`ErrorCode`](/aimatey/api/errors) that says what happened:

| Code | Meaning |
|------|---------|
| `STREAM_INTERRUPTED` | The connection broke, or the stream ended before the answer was complete |
| `NETWORK_ERROR` | The connection was refused |
| `PROVIDER_TIMEOUT` | A deadline passed, for example of `AbortSignal.timeout()` |
| `STREAM_CANCELLED` | You cancelled the request |
| `INVALID_REQUEST`, `INVALID_API_KEY`, `INSUFFICIENT_PERMISSIONS`, `UNSUPPORTED_MODEL`, `RATE_LIMIT_EXCEEDED`, `PROVIDER_ERROR` | The provider answered with an error. The code is the one that `chat()` throws. `PROVIDER_ERROR` is also for every other error |
| `MODEL_LOADING` | Ollama is still loading the model |
| `STREAM_PARSE_ERROR` | The provider sent something that is not valid |

`details.retryable` says whether a retry can help. `details` also has the `statusCode` and
`retryAfter` (in ms) of the provider, when they are known, and the `type` of an `error` event of
Anthropic, such as `overloaded_error`.

Before `aimatey-backend` 0.16.0, the code was often the name of a JavaScript error, such as
`TypeError` or `RateLimitError`. Change code that compares `error.code` with such a name.

For a backend of your own, `errorToStreamChunk(error, sequence, options)` from
`@johnhenry/aimatey-utils` makes the chunk.

Replicate has no stream here: `executeStream()` waits for the prediction and gives
the whole answer as one chunk. An abort cancels the prediction.

An answer that hit the token limit or a content filter is a `done` chunk with the
finish reason `length` or `content_filter`. If the connection breaks after a
complete answer, `done` has the field `interrupted`. A tool call whose arguments
are not a JSON object is an error, so a tool never runs with input that the model
did not send.

These codes come from the backend. What you get from `bridge.chatStream()` is in
the format of your frontend; see
[Limitations](/aimatey/guides/limitations#stream-errors-depend-on-the-frontend-format).

## Provider Comparison

### By Use Case

#### Best for Production
1. **OpenAI** - Most reliable, widely tested
2. **Anthropic** - Excellent quality, large context
3. **Google Gemini** - Strong multi-modal capabilities

#### Best for Cost Optimization
1. **DeepSeek** - Cheapest cloud option
2. **Ollama** - Free (local)
3. **Groq** - Generous free tier

#### Best for Speed
1. **Groq** - 500+ tokens/sec
2. **Gemini Flash** - Very fast
3. **Claude Haiku** - Fast cloud model

#### Best for Privacy
1. **Ollama** - 100% local
2. **LM Studio** - Local with GUI
3. Self-hosted options

### Feature Matrix

| Provider | Streaming | Tools | Vision | Context | Speed |
|----------|-----------|-------|--------|---------|-------|
| OpenAI | ✅ | ✅ | ✅ | 128K | Fast |
| Anthropic | ✅ | ✅ | ✅ | 1M | Fast |
| Gemini | ✅ | ✅ | ✅ | 2M | Fast |
| Groq | ✅ | ⚠️ | ❌ | 32K | **Very Fast** |
| DeepSeek | ✅ | ✅ | ❌ | 64K | Medium |
| Ollama | ✅ | ⚠️ | ❌ | Varies | Slow |

Tools also work with Azure OpenAI, Cloudflare and AWS Bedrock. Some models there have no
tools, and the provider then answers with an error. Perplexity and Replicate have no tools:
the calls and results of a conversation are sent as text, and the response has a warning of
the category `tool-unsupported`. Before `aimatey-backend` 0.14.0, Azure OpenAI, Cloudflare and
Bedrock did not send tools.

## Switching Providers

### Simple Switch

Change providers by only changing the backend:

```typescript
// Before: OpenAI
const bridge = new Bridge(
  new OpenAIFrontendAdapter(),
  new OpenAIBackendAdapter({ apiKey: openaiKey })
);

// After: Anthropic (only change backend!)
const bridge = new Bridge(
  new OpenAIFrontendAdapter(), // Same frontend
  new AnthropicBackendAdapter({ apiKey: anthropicKey })
);
```

### Environment-Based

Use different providers for dev/prod:

```typescript
const backend = process.env.NODE_ENV === 'production'
  ? new AnthropicBackendAdapter({ apiKey: process.env.ANTHROPIC_API_KEY })
  : new OllamaBackendAdapter({ baseURL: 'http://localhost:11434' });

const bridge = new Bridge(new OpenAIFrontendAdapter(), backend);
```

### Multi-Provider Fallback

Use Router for automatic failover:

```typescript
import { Bridge, Router } from '@johnhenry/aimatey-core';

// A Router is a BackendAdapter, so it goes *inside* a Bridge.
const router = new Router({
  routingStrategy: 'explicit',
  defaultBackend: 'anthropic',
  fallbackStrategy: 'sequential',
});

router
  .register('anthropic', new AnthropicBackendAdapter({ apiKey: process.env.ANTHROPIC_API_KEY }))
  .register('openai', new OpenAIBackendAdapter({ apiKey: process.env.OPENAI_API_KEY }))
  .register('groq', new GroqBackendAdapter({ apiKey: process.env.GROQ_API_KEY }));

router.setFallbackChain(['openai', 'groq']);

const bridge = new Bridge(new OpenAIFrontendAdapter(), router);

// Automatically tries Anthropic, then OpenAI, then Groq
const response = await bridge.chat({
  model: 'gpt-4',
  messages: [{ role: 'user', content: 'Hello!' }]
});
```

## Cost Optimization

### Route by Complexity

```typescript
const router = new Router({
  routingStrategy: 'custom',
  // customRouter is async and returns a backend NAME (or null to fall through)
  customRouter: async (request, availableBackends) => {
    const messageLength = JSON.stringify(request.messages).length;

    const preferred =
      messageLength < 100 ? 'deepseek'   // simple queries
      : messageLength < 500 ? 'groq'     // moderate queries
      : messageLength < 2000 ? 'openai'  // complex queries
      : 'anthropic';                     // very complex queries

    return availableBackends.includes(preferred) ? preferred : (availableBackends[0] ?? null);
  },
});

router
  .register('deepseek', new DeepSeekBackendAdapter({ apiKey: process.env.DEEPSEEK_API_KEY })) // Cheap
  .register('groq', new GroqBackendAdapter({ apiKey: process.env.GROQ_API_KEY }))             // Fast
  .register('openai', new OpenAIBackendAdapter({ apiKey: process.env.OPENAI_API_KEY }))       // Powerful
  .register('anthropic', new AnthropicBackendAdapter({ apiKey: process.env.ANTHROPIC_API_KEY })); // Most capable

const bridge = new Bridge(new OpenAIFrontendAdapter(), router);
```

**Potential savings:** Up to 90% compared to always using GPT-4.

## Provider-Specific Features

### OpenAI: JSON Mode

```typescript
const bridge = new Bridge(
  new OpenAIFrontendAdapter(),
  new OpenAIBackendAdapter({ apiKey })
);

const response = await bridge.chat({
  model: 'gpt-4',
  messages: [{ role: 'user', content: 'Return a user object' }],
  response_format: { type: 'json_object' }
});
```

### Anthropic: Extended Context

```typescript
const bridge = new Bridge(
  new OpenAIFrontendAdapter(),
  new AnthropicBackendAdapter({ apiKey })
);

// Claude supports up to 200K tokens!
const longDocument = fs.readFileSync('long-doc.txt', 'utf-8');

const response = await bridge.chat({
  model: 'claude-haiku-4-5-20251001',
  messages: [
    { role: 'user', content: `Summarize this:\n\n${longDocument}` }
  ]
});
```

## Best Practices

### 1. Use Environment Variables

```typescript
const backend = new AnthropicBackendAdapter({
  apiKey: process.env.ANTHROPIC_API_KEY // Don't hardcode!
});
```

### 2. Set Timeouts

```typescript
const backend = new OpenAIBackendAdapter({
  apiKey: process.env.OPENAI_API_KEY,
  timeout: 30000 // 30 seconds
});
```

### 3. Handle Errors

```typescript
import { AdapterError, ErrorCode } from '@johnhenry/aimatey-errors';

try {
  const response = await bridge.chat(request);
} catch (error) {
  if (!(error instanceof AdapterError)) throw error;

  if (error.code === ErrorCode.RATE_LIMIT_EXCEEDED) {
    console.log('Rate limited, waiting...');
    await sleep(1000);
  } else if (error.code === ErrorCode.INVALID_API_KEY) {
    console.error('Invalid API key');
  } else {
    console.error('Error:', error.code, error.message);
  }
}
```

### 4. Monitor Costs

```typescript
import { createCostTrackingMiddleware } from '@johnhenry/aimatey-middleware';

bridge.use(createCostTrackingMiddleware({
  dailyThreshold: 100,
  onThresholdExceeded: (cost, threshold) => {
    console.error(`Spend passed $${threshold} (last request $${cost.totalCost.toFixed(4)})`);
  }
}));
```

## See Also

- [Frontend Adapters](/aimatey/packages/frontend) - Available input formats
- [Core Package](/aimatey/packages/core) - Bridge and Router
- [Middleware](/aimatey/packages/middleware) - Add logging, caching, etc.
- [Integration Patterns](/aimatey/patterns) - Production patterns
- [Examples on GitHub](https://github.com/johnhenry/aimatey/tree/main/packages/aimatey-docs/examples/02-providers) - Provider examples
