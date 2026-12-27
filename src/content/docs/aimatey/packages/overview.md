---
title: "Packages Overview"
description: "Map of the aimatey monorepo: all 29 published @johnhenry/aimatey-* packages, what each one does, and which ones to install."
sidebar:
  order: 40
---

aimatey is organized as a monorepo of 30 packages — 29 published to npm under the `@johnhenry` scope, plus the private package that builds this documentation site. This modular approach allows you to install only what you need.

## Package Architecture

```text
@johnhenry/aimatey-* (29 published packages)
├── Foundation Packages (6)
│   ├── @johnhenry/aimatey-core          # Bridge, Router, Middleware
│   ├── @johnhenry/aimatey-types         # TypeScript types
│   ├── @johnhenry/aimatey-errors        # Error classes
│   ├── @johnhenry/aimatey-utils         # Utilities
│   ├── @johnhenry/aimatey-testing       # Test utilities
│   └── @johnhenry/aimatey               # Umbrella (exports only VERSION)
│
├── Adapter Packages (3)
│   ├── @johnhenry/aimatey-frontend        # Frontend adapters (7 formats)
│   ├── @johnhenry/aimatey-backend         # Backend adapters (cloud + local providers)
│   └── @johnhenry/aimatey-backend-browser # Browser backends (3 providers)
│
├── Middleware & Patterns (2)
│   ├── @johnhenry/aimatey-middleware    # Middleware
│   └── @johnhenry/aimatey-patterns      # Production integration patterns
│
├── Tool Calling (1)
│   └── @johnhenry/aimatey-mcp           # MCP (Model Context Protocol) tools
│
├── HTTP Integration (2)
│   ├── @johnhenry/aimatey-http-core     # Core HTTP utilities
│   └── @johnhenry/aimatey-http          # Framework integrations (6)
│
├── React Integration (4)
│   ├── @johnhenry/aimatey-react-core    # Core hooks
│   ├── @johnhenry/aimatey-react-hooks   # Extended hooks
│   ├── @johnhenry/aimatey-react-stream  # Streaming components
│   └── @johnhenry/aimatey-react-nextjs  # Next.js integration
│
├── SDK Wrappers (1)
│   └── @johnhenry/aimatey-wrapper       # SDK compatibility layer
│
├── Native Backends (5)
│   ├── @johnhenry/aimatey-native-node-llamacpp  # llama.cpp
│   ├── @johnhenry/aimatey-native-apple          # Apple on-device models
│   ├── @johnhenry/aimatey-native-model-runner   # Model runner base class
│   ├── @johnhenry/aimatey-native-onnx           # Shared ONNX Runtime layer
│   └── @johnhenry/aimatey-native-laya           # Laya typed-decision backends
│
├── Models, Tool Protocols & Agents (4)
│   ├── @johnhenry/aimatey-models                # Model catalog
│   ├── @johnhenry/aimatey-tool-protocols        # Text and code tool calling for runTools
│   ├── @johnhenry/aimatey-interactions          # Deterministic interaction engine
│   └── @johnhenry/aimatey-simulation            # Multi-agent simulation scheduler
│
└── CLI Tools (1)
    └── @johnhenry/aimatey-cli           # Command-line utilities
```

## Foundation Packages

### [@johnhenry/aimatey-core](/aimatey/packages/core)

The core package containing Bridge, Router, and Middleware functionality.

**Install:** `npm install @johnhenry/aimatey-core`

**Key Exports:**
- `Bridge` - Connect frontend and backend adapters
- `Router` / `createRouter()` - Multi-backend routing
- `MiddlewareStack` - Middleware management

**Use when:** Every aimatey project needs this package.

---

### @johnhenry/aimatey-types

TypeScript type definitions shared across all packages.

**Install:** `npm install @johnhenry/aimatey-types`

**Key Types:**
- `IRChatRequest` - IR request format
- `IRChatResponse` - IR response format
- `BackendAdapter` - Backend interface
- `FrontendAdapter` - Frontend interface

**Use when:** You need TypeScript types (automatically included as dependency).

---

### @johnhenry/aimatey-errors

Error classes and error handling utilities.

**Install:** `npm install @johnhenry/aimatey-errors`

**Key Exports:**
- `AdapterError` - Base error class for every adapter error
- `ProviderError`, `NetworkError`, `RateLimitError`, `AuthenticationError`,
  `AuthorizationError`, `ValidationError`, `AdapterConversionError`,
  `StreamError`, `RouterError`, `MiddlewareError`
- `ErrorCode` - Machine-readable error codes

**Use when:** You need specific error handling.

---

### @johnhenry/aimatey-utils

Shared utility functions for stream processing and more.

**Install:** `npm install @johnhenry/aimatey-utils`

**Key Functions:**
- `collectStream()` - Collect stream chunks
- `streamToText()` - Extract text from stream
- `processStream()` - Process with callbacks

**Use when:** Working with streams or need utilities.

---

### @johnhenry/aimatey-testing

Testing utilities and mock adapters.

**Install:** `npm install -D @johnhenry/aimatey-testing`

It works with any test runner. Before 0.4.0, the main entry needed `vitest`.

**Key Exports:**
- `loadFixture()`, `loadProviderFixtures()`, `findFixtures()` - Load recorded provider fixtures
- `captureChat()`, `captureStream()`, `createCaptureMiddleware()` - Record new fixtures
- `createMockFromFixture()`, `createConfigurableMock()`, `replayStreamWithTiming()` - Replay them
- `assertValidChatRequest()`, `assertValidChatResponse()`, `assertValidStreamSequence()` - Assertions
- `buildChatRequest()`, `extractTextFromResponse()`, `accumulateStreamText()` - Test helpers
- `generateChatRequest()`, `forAll()`, `SeededRandom` - Property-based testing

A plain mock backend adapter is not here: `MockBackendAdapter` lives in
`@johnhenry/aimatey-backend-browser`, subpath `./mock`.

**Use when:** Writing tests for AI integrations.

---

### @johnhenry/aimatey

Umbrella package for convenience.

**Install:** `npm install @johnhenry/aimatey`

**Includes:** Commonly-used packages bundled together.

**Use when:** You want quick setup without picking individual packages.

## Adapter Packages

### [@johnhenry/aimatey-frontend](/aimatey/packages/frontend)

Frontend adapters for different input formats.

**Install:** `npm install @johnhenry/aimatey-frontend`

**Adapters (7):**
- OpenAI format
- Anthropic format
- Gemini format
- Mistral format
- Ollama format
- Chrome AI format
- Generic IR format

**Use when:** You need to accept requests in specific formats.

---

### [@johnhenry/aimatey-backend](/aimatey/packages/backend)

Backend adapters for cloud and local AI providers.

**Install:** `npm install @johnhenry/aimatey-backend`

**Providers:**
- Cloud: OpenAI, Anthropic, Gemini, Groq, Mistral, Cohere, and many more
- Local: Ollama, LMStudio

**Use when:** You need to execute requests on AI providers.

---

### @johnhenry/aimatey-backend-browser

Browser-compatible backends.

**Install:** `npm install @johnhenry/aimatey-backend-browser`

**Backends (3):**
- Chrome AI
- Mock backend
- Function-based backend

**Use when:** Building browser applications.

## Integration Packages

### [@johnhenry/aimatey-middleware](/aimatey/packages/middleware)

10 built-in middleware types.

**Install:** `npm install @johnhenry/aimatey-middleware`

**Middleware:**
- Logging, Caching, Retry, Transform
- Cost Tracking, OpenTelemetry, Security
- Rate Limiting, Validation, Conversation History

**Use when:** You need logging, caching, retry, or monitoring.

---

### @johnhenry/aimatey-patterns

Production integration patterns built on top of core routing and middleware.

**Install:** `npm install @johnhenry/aimatey-patterns`

**Key Exports:**
- `createComplexityRouter()` - Route by query complexity
- `createParallelAggregator()` - Fan out to multiple backends and aggregate
- `createFailoverMiddleware()` - Automatic failover
- `createCostOptimizer()` - Cost-optimized backend selection
- `createBatchProcessor()` - Batch request processing

**Use when:** You want ready-made production patterns (complexity routing, parallel aggregation, failover, cost optimization, batching).

---

### @johnhenry/aimatey-mcp

MCP (Model Context Protocol) tool-calling support - translate MCP tools into the IR tool-execution loop via an injectable client.

**Install:** `npm install @johnhenry/aimatey-mcp`

**Key Exports:**
- `mcpToolsToDefinitions()` - Expose MCP tools as IR tool definitions
- `runMcpTools()` - Drive the tool-execution loop against an MCP client
- `mcpToolToIRTool()` / `extractMcpResultText()` - Conversion helpers

**Use when:** You want models to call MCP server tools through aimatey.

---

### @johnhenry/aimatey-http

HTTP server integrations.

**Install:** `npm install @johnhenry/aimatey-http`

**Frameworks (6):**
- Express, Fastify, Hono, Koa, Node.js http, Deno

**Use when:** Building HTTP APIs. See [HTTP handlers](/aimatey/packages/http) for
which web pages may use them.

---

### @johnhenry/aimatey-http-core

Framework-agnostic HTTP core utilities shared by the framework integrations.

**Install:** `npm install @johnhenry/aimatey-http-core`

**Use when:** Building a custom HTTP integration (automatically included by `@johnhenry/aimatey-http`).

---

### @johnhenry/aimatey-react-core

Core React hooks.

**Install:** `npm install @johnhenry/aimatey-react-core`

**Hooks:**
- `useChat()` - Chat interface
- `useCompletion()` - Text completion
- `useObject()` - Structured output

The hooks read the streams of all chat frontends. A message with the role `user`, the
question sent back, is not shown. If the last event of an answer has the whole text again,
it is not shown twice.

A failed answer, or one that is cut in the middle of an event, calls `onError` and sets
`error`. `onFinish` is then not called, except in `useObject`, which passes it the error. The
text up to the failure stays, unless `useChat` has `keepLastMessageOnError: false`.

Since `aimatey-react-core` 0.3.0, this is also so for an answer that stops between two events, if
its format always has an end: that of OpenAI, Mistral, Anthropic, Ollama or the Generic frontend.
The error is "The answer was cut off". Before, such an answer counted as complete. In other formats,
such as that of Gemini, the hooks cannot tell and take it as the end.

:::caution[A server of your own that copies such a format]
It has to send the end too, or every answer now calls `onError`. For chunks with
`object: 'chat.completion.chunk'`, that is a `finish_reason` or `data: [DONE]`. A server that writes only
`{ content }`, `{ text }` or `choices` needs no end. The handlers of aimatey send it.
:::

`stop()` ends a request without `onFinish`. When the component unmounts, its requests end
too, and neither `onFinish` nor `onError` is called. Save an answer on the server if it has
to be kept after the user leaves the page. `useChat` leaves assistant messages without a
text out of its requests, for example one that was stopped before the first word; they stay
in `messages`. With `sendExtraMessageFields`, one that has tool calls is still sent, but not
with `direct`.

`useChat({ direct: { backend } })` calls a backend without a server. With
`autoExecuteTools` it runs tools for up to 10 rounds and sends their results each time, so
one message can make up to 11 requests. `maxToolRounds` changes that.

Before `aimatey-react-core` 0.1.15, an error inside a stream was skipped, so a part of an
answer looked complete. Only the streams of the OpenAI and Mistral frontends were read, and
`direct` needed `maxToolRounds`. Before 0.1.16, an answer was read to its end after an
unmount, and then called `onFinish`. Before 0.2.0, `maxToolRounds` counted the requests: the
tools of the last round ran, and then the chat failed without sending their results.

**Use when:** Building React chat applications.

---

### @johnhenry/aimatey-react-hooks

Extended React hooks.

**Install:** `npm install @johnhenry/aimatey-react-hooks`

**Hooks:**
- `useAssistant()` - Assistant API
- `useStream()` - Generic streaming
- `useTokenCount()` - Token counting

`stop()` of `useStream()` cancels the source. The text so far stays, and `onComplete` is not
called. A new stream, or an unmount, stops the one that still runs. Before
`aimatey-react-hooks` 0.2.9, `stop()` only set `isStreaming` to `false`, and the text went on.

**Use when:** You need advanced React features.

---

### @johnhenry/aimatey-react-stream

React streaming utilities.

**Install:** `npm install @johnhenry/aimatey-react-stream`

**Key Exports:**
- `StreamProvider` / `StreamContext` - Share streaming state across components

**Use when:** You need streaming UI primitives beyond the hooks.

---

### @johnhenry/aimatey-react-nextjs

Next.js integration.

**Install:** `npm install @johnhenry/aimatey-react-nextjs`

**Features:**
- App Router support
- Server Actions
- API Routes

`transformChunk` of `createChatHandler()` changes the text of an answer; see
[`transformText`](/aimatey/api/bridge). For what a browser may send, and for `toRequest`, see
[Next.js requests](/aimatey/packages/http#nextjs-requests).

**Use when:** Building Next.js applications.

---

### @johnhenry/aimatey-wrapper

Drop-in SDK replacements.

**Install:** `npm install @johnhenry/aimatey-wrapper`

**Wrappers:**
- OpenAI SDK
- Anthropic SDK
- Chrome AI API
- Any method wrapper

With `autoExecuteTools`, `createChat()` runs tools for up to `maxToolRounds` rounds. When the model calls tools again after
that, it throws a `MaxToolRoundsError`, which has the last answer in `response`. Before
`aimatey-wrapper` 0.4.0 it was a plain `Error` with the same message.

**Use when:** You want SDK compatibility.

---

### @johnhenry/aimatey-cli

Command-line tools.

**Install:** `npm install -g @johnhenry/aimatey-cli`

**Features:**
- Format conversion
- Backend generation
- Proxy server
- Ollama emulation

**Use when:** You need CLI utilities.

## Native Backends

### @johnhenry/aimatey-native-node-llamacpp

Run llama.cpp models locally from Node.js.

**Install:** `npm install @johnhenry/aimatey-native-node-llamacpp`

**Use when:** Running GGUF models on-device from Node.js. See [Native backends](/aimatey/packages/native).

---

### @johnhenry/aimatey-native-apple

Apple native backend for on-device models.

**Install:** `npm install @johnhenry/aimatey-native-apple`

**Use when:** Targeting Apple platforms with on-device inference.

---

### @johnhenry/aimatey-native-model-runner

Model runner base class shared by the native backends.

**Install:** `npm install @johnhenry/aimatey-native-model-runner`

**Use when:** Building your own native backend (automatically included by the native backends).

## Installation Strategies

### Minimal Setup

For basic usage:

```bash
npm install @johnhenry/aimatey-core \
            @johnhenry/aimatey-frontend \
            @johnhenry/aimatey-backend
```

```typescript
import { Bridge } from '@johnhenry/aimatey-core';
import { OpenAIFrontendAdapter } from '@johnhenry/aimatey-frontend/openai';
import { AnthropicBackendAdapter } from '@johnhenry/aimatey-backend/anthropic';
```

### Full Setup

For all features:

```bash
npm install @johnhenry/aimatey-core \
            @johnhenry/aimatey-frontend \
            @johnhenry/aimatey-backend \
            @johnhenry/aimatey-middleware \
            @johnhenry/aimatey-http
```

### React App

For React applications:

```bash
npm install @johnhenry/aimatey-core \
            @johnhenry/aimatey-frontend \
            @johnhenry/aimatey-backend \
            @johnhenry/aimatey-react-core \
            @johnhenry/aimatey-react-hooks
```

```typescript
import { OpenAIFrontendAdapter } from '@johnhenry/aimatey-frontend/openai';
import { OpenAIBackendAdapter } from '@johnhenry/aimatey-backend/openai';
```

### HTTP API

For HTTP APIs:

```bash
npm install @johnhenry/aimatey-core \
            @johnhenry/aimatey-frontend \
            @johnhenry/aimatey-backend \
            @johnhenry/aimatey-http \
            @johnhenry/aimatey-middleware
```

## Package Dependencies

| Package | `@johnhenry/aimatey-*` dependencies | Peer dependencies |
|---------|-------------------------------------|-------------------|
| aimatey-core | types, utils, errors | - |
| aimatey-frontend | types, utils, errors | - |
| aimatey-backend | types, utils, errors | - |
| aimatey-middleware | core, types, utils, errors | `@opentelemetry/*` |
| aimatey-http | core, types, http-core | express, fastify, hono, koa |
| aimatey-react-core | core, types, wrapper | react |

## Version Compatibility

The packages are versioned independently, so their version numbers differ. Install
them with `npm install` and keep the caret ranges npm writes.

## TypeScript Support

All packages include TypeScript definitions:

```typescript
import type {
  IRChatRequest,
  BackendAdapter,
  Middleware
} from '@johnhenry/aimatey-types';
```

## Next Steps

- **[Installation Guide](/aimatey/getting-started/installation)** - Get started
- **[Core Package](/aimatey/packages/core)** - Bridge and Router
- **[Frontend Adapters](/aimatey/packages/frontend)** - Input formats
- **[Backend Adapters](/aimatey/packages/backend)** - AI providers
- **[Middleware](/aimatey/packages/middleware)** - Middleware types
- **HTTP Integration** - Web frameworks (see [Tutorial 04](/aimatey/tutorials/beginner/building-chat-api))
- **React Hooks** - React components (see [example](https://github.com/johnhenry/aimatey/tree/main/packages/aimatey-docs/examples/07-advanced-patterns/05-react-integration.ts))
- **SDK Wrappers** - SDK compatibility (see [examples](https://github.com/johnhenry/aimatey/tree/main/packages/aimatey-docs/examples/06-sdk-wrappers))
- **[CLI](/aimatey/packages/cli)** - Command-line utilities

---

**Need help choosing packages?** Check the [Quick Start](/aimatey/getting-started/quick-start) guide or explore [examples](https://github.com/johnhenry/aimatey/tree/main/packages/aimatey-docs/examples).
