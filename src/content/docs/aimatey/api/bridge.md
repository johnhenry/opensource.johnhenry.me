---
title: "Bridge API"
description: "API reference for the Bridge class: construction, chat and streaming methods, middleware, and events."
sidebar:
  order: 52
---

Complete API reference for the `Bridge` class - the core component for connecting frontend and backend adapters.

## Constructor

### `new Bridge(frontend, backend, config?)`

Creates a new Bridge instance.

**Parameters:**

- `frontend: FrontendAdapter` - Adapter for parsing input format
- `backend: BackendAdapter | Router` - Adapter (or router) that executes requests against an AI provider
- `config?: Partial<BridgeConfig>` - Optional configuration (see [BridgeConfig](#bridgeconfig))

**Returns:** `Bridge` instance

**Example:**

```typescript
import { Bridge } from '@johnhenry/aimatey-core';
import { OpenAIFrontendAdapter } from '@johnhenry/aimatey-frontend/openai';
import { AnthropicBackendAdapter } from '@johnhenry/aimatey-backend/anthropic';

const bridge = new Bridge(
  new OpenAIFrontendAdapter(),
  new AnthropicBackendAdapter({
    apiKey: process.env.ANTHROPIC_API_KEY
  }),
  {
    timeout: 30000,
    retries: 3
  }
);
```

## Methods

### `chat(request, options?)`

Execute a chat completion request.

**Parameters:**

- `request: any` - Request in frontend adapter format
- `options?: RequestOptions` - Per-request overrides (see [RequestOptions](#requestoptions))

**Returns:** `Promise<any>` - Response in frontend adapter format

**Throws:**
- `ProviderError` - If the provider API returns an error
- `NetworkError` - If the network request fails
- `ValidationError` - If request validation fails
- `AdapterError` (`CONNECTION_TIMEOUT` / `PROVIDER_TIMEOUT`) - If the request times out
- `StreamError` (`STREAM_CANCELLED`) - If you cancel the request with its `signal`
- `AdapterError` (`ROUTING_FAILED`) - If `options.backend` names a backend that is not registered

**Example:**

```typescript
const response = await bridge.chat({
  model: 'gpt-4',
  messages: [
    { role: 'user', content: 'Hello!' }
  ]
});

console.log(response.choices[0].message.content);
```

---

### `chatStream(request, options?)`

Execute a streaming chat completion request.

**Parameters:**

- `request: any` - Request in frontend adapter format (with `stream: true`)
- `options?: RequestOptions` - Per-request overrides (see [RequestOptions](#requestoptions))

**Returns:** `AsyncGenerator<any>` - Stream of chunks in frontend adapter format. `chatStream()`
is an async generator, so it returns the stream synchronously - do not `await` the call itself.

**Throws:**
- `ValidationError` - If request validation fails
- `AdapterConversionError` - If the frontend cannot read the request
- `MiddlewareError` - If a middleware throws
- `AdapterError` (`ROUTING_FAILED`) - If `options.backend` names a backend that is not registered
- `AdapterError` (`UNSUPPORTED_FEATURE`) - If the backend has no chat streams

An error of the provider, or one in the middle of the stream, is not thrown, except with the Chrome
AI frontend. It is the last value of the stream, in the format of the frontend; see
[Limitations](/aimatey/guides/limitations#stream-errors-depend-on-the-frontend-format).

**Example:**

```typescript
import { isOpenAIStreamError } from '@johnhenry/aimatey-frontend/openai';

const stream = bridge.chatStream({
  model: 'gpt-4',
  messages: [{ role: 'user', content: 'Count to 10' }],
  stream: true
});

for await (const chunk of stream) {
  if (isOpenAIStreamError(chunk)) throw new Error(chunk.error.message);
  process.stdout.write(chunk.choices[0]?.delta?.content ?? '');
}
```

---

### `use(middleware)`

Add middleware to the bridge.

**Parameters:**

- `middleware: Middleware` - Middleware to add to the chain

**Returns:** `Bridge` (for chaining)

**Example:**

```typescript
import { createLoggingMiddleware, createCachingMiddleware } from '@johnhenry/aimatey-middleware';

bridge
  .use(createLoggingMiddleware({ level: 'info' }))
  .use(createCachingMiddleware({ ttl: 3_600_000, unidentified: 'share' })); // ms; single-user
```

---

### `executeIR(request, options?)`

Execute a request using the IR format directly (bypassing the frontend adapter).

**Parameters:**

- `request: IRChatRequest` - Request in IR format
- `options?: RequestOptions` - Per-request overrides (see [RequestOptions](#requestoptions))

**Returns:** `Promise<IRChatResponse>` - Response in IR format

**Example:**

```typescript
const irResponse = await bridge.executeIR({
  messages: [{ role: 'user', content: 'Hello' }],
  parameters: {
    model: 'claude-haiku-4-5-20251001',
    temperature: 0.7
  },
  metadata: {
    requestId: 'req_1',
    timestamp: Date.now()
  }
});

console.log(irResponse.message.content);
```

---

### `executeIRStream(request, options?)`

Execute a streaming request using IR format directly. This is an async generator -
it returns the stream synchronously, so the call itself is not awaited.

**Parameters:**

- `request: IRChatRequest` - Request in IR format with streaming enabled
- `options?: RequestOptions` - Per-request overrides (see [RequestOptions](#requestoptions))

**Returns:** `IRChatStream` - `AsyncGenerator<IRStreamChunk>`

**Example:**

```typescript
const stream = bridge.executeIRStream({
  messages: [{ role: 'user', content: 'Hello' }],
  parameters: { model: 'claude-haiku-4-5-20251001' },
  metadata: { requestId: 'req_2', timestamp: Date.now() },
  stream: true
});

for await (const chunk of stream) {
  if (chunk.type === 'content') {
    process.stdout.write(chunk.delta);
  } else if (chunk.type === 'error') {
    throw new Error(chunk.error.message);
  }
}
```

---

### `clone(config)`

`frontend` and `backend` are readonly - a bridge cannot be re-pointed at a
different adapter after construction. To run the same request through another
provider, build a second bridge; to change only configuration, `clone()` returns
a new bridge with the same adapters and middleware and a merged config.

**Parameters:**

- `config: Partial<BridgeConfig>` - Configuration overrides

**Returns:** `Bridge` - A new bridge instance

**Example:**

```typescript
import { OpenAIBackendAdapter } from '@johnhenry/aimatey-backend/openai';

// Same adapters, longer timeout
const patientBridge = bridge.clone({ timeout: 120000 });

// A different backend means a new bridge
const openaiBridge = new Bridge(
  bridge.frontend,
  new OpenAIBackendAdapter({ apiKey: process.env.OPENAI_API_KEY })
);
```

---

### `decide(state, questions, options?)`

Answer typed questions about a state in one call. Needs a backend whose
`capabilities.decisions` is true and that implements `decide()`; it need not
support chat. The request is pre-flight validated against the backend's declared
types and limits, then runs through the decision middleware chain.

**Parameters:**

- `state: unknown` - Text, a structured object or an array
- `questions: Record<string, IRDecisionQuestion>` - Named `choice` / `score` / `noul` questions
- `options?: DecisionOptions` - `model`, `signal`, `metadata`, `principal`, `custom`

**Returns:** `Promise<IRDecisionResponse>` - `answers` keyed by question name, plus `model`, `usage`

```typescript
const { answers } = await bridge.decide(ticket, {
  refund: { type: 'noul', instructions: 'Does the customer ask for a refund?' },
});
```

See the [Decisions guide](/aimatey/guides/decisions/).

---

### `decideFrom(request, options?)`

Like `decide()`, for callers that speak a provider's wire format: the frontend's
`decisionToIR()` builds the IR request and `decisionFromIR()` shapes the
response. Throws `UNSUPPORTED_FEATURE` when the frontend has no decision hooks
(`TypeSafeFrontendAdapter`, `LayaFrontendAdapter`, `VercelDecideFrontendAdapter`
and `OpenRouterDecisionsFrontendAdapter` do).

---

### `decideBatch(states, questions, options?)`

The same questions over many states, in input order, through exactly what
`decide()` does. `options` extends `DecisionOptions` with `concurrency` (default:
the backend's `decisionLimits.maxConcurrency`, else 4), `onProgress(done, total)`
and `onError` (`'throw'`, the default, or `'collect'`, which returns a
`PromiseSettledResult` per state).

---

### `useDecision(middleware)`

Register a `DecisionMiddleware` (`(request, next) => Promise<IRDecisionResponse>`),
outermost first. Separate from `use()`, which is the chat stack. Returns the bridge.

---

### `on(event, handler)`

Subscribe to bridge events.

**Parameters:**

- `event: BridgeEventType | '*'` - Event name, or `'*'` for every event
- `handler: BridgeEventListener` - Event handler function

**Returns:** `Bridge` (for chaining). `off()` and `once()` have the same shape.

**Events:**

`BridgeEventType` declares eleven event names (see [BridgeEventType](#bridgeeventtype)),
but only these eight are emitted by `Bridge` today:

- `request:start` - Fired before a non-streaming request is sent
- `request:success` - Fired after a successful non-streaming response
- `request:error` - Fired when a non-streaming request fails
- `stream:start` - Fired when streaming starts
- `stream:complete` - Fired when streaming finishes
- `stream:error` - Fired when a stream fails, in place of `stream:complete`
- `backend:selected` - Fired for each backend that a `Router` tries for the request
- `backend:failover` - Fired before that when the backend takes over from one that failed

The remaining names (`request:cancelled`, `stream:chunk`, `middleware:executed`) are
reserved and never fire.

**The backends of a request:**

The two `backend:` events need a bridge whose backend is a [`Router`](/aimatey/api/router).
They come for `chat()` and `chatStream()`, whatever the routing and fallback strategy. With a
`Router` inside a `Router`, only the attempts of the outer one are reported.

```typescript
bridge.on('*', (event) => {
  if (event.type === 'backend:selected') {
    console.log(event.requestId, 'tries', event.backend);
  } else if (event.type === 'backend:failover') {
    console.log(event.requestId, event.previousBackend, 'failed:', event.reason);
  }
});
// 7c1e... tries openai
// 7c1e... openai failed: RATE_LIMIT_EXCEEDED
// 7c1e... tries anthropic
```

- `backend` and `previousBackend` are the names from `router.register()`.
- `reason` is an [`ErrorCode`](/aimatey/api/errors), `UNKNOWN_ERROR` if the failure had none.
- `requestId` is the one of `request:start` and `stream:start`.
- The number of `backend:selected` events is the number of attempts. A retry, of the bridge or
  of a middleware, is a new attempt. With `fallbackStrategy: 'parallel'` each backend that is
  tried at the same time has its own two events.
- `previousBackend` is not set if the router could not select a backend at first.
- The events have no request, no error object and no text of an error, so they can go to a log
  as they are. Use `request:error` for the details.

Before `aimatey-core` 0.12.0 these two never fired.

**Streams that fail:** backends report a failure with an `error` chunk. The bridge then emits
`stream:error`, counts the request as failed in `getStats()`, and middleware gets the error from
`next()`. Before `aimatey-core` 0.13.0 such a stream counted as a success, unless the frontend
threw the error, so your count of failed requests can go up.

A deadline that passes, `signal: AbortSignal.timeout(ms)`, is a failure too, with the code
`PROVIDER_TIMEOUT`, and the client gets the error of the stream. So is a backend, or a middleware for
streams, that throws. Before `aimatey-core` 0.14.0 the stream just ended at the deadline, and with
most frontends both counted as a success. A request that you cancel is no failure in
`getStats()`: it counts under `successfulRequests`. Before `aimatey-core` 0.14.1, a cancelled
`bridge.chat()` counted as a failure.

**Example:**

```typescript
bridge.on('request:start', (event) => {
  console.log('Request:', event.request.messages);
});

bridge.on('request:success', (event) => {
  console.log('Response tokens:', event.response?.usage?.totalTokens);
});

bridge.on('request:error', (event) => {
  console.error('Error:', event.error?.message);
});
```

---

### `runTools(options)`

Run a tool-calling loop: call the model, run the tools it asks for, send the
results back, and repeat until it answers.

```typescript
const result = await bridge.runTools({
  model: 'gpt-4',
  prompt: 'What is the weather in Paris?',
  tools: {
    get_weather: {
      description: 'Current weather for a city',
      parameters: {
        type: 'object',
        properties: { city: { type: 'string' } },
        required: ['city'],
      },
      execute: async (input) => ({ city: input.city, tempC: 18 }),
    },
  },
  maxIterations: 5,                 // default 10
  onMaxIterations: 'return',        // default 'throw'
  stopWhen: (state) => state.toolCalls.length >= 3,
});

console.log(result.status, result.text);
```

`result.status` is `'completed'`, `'stop-when'`, `'max-iterations'`,
`'max-denials'` or `'aborted'`. `text` is empty unless it is `'completed'`.
Other options include `messages`, `signal` and `onAbort`, `gate` and `onReview`
(approve each call), `onStepFinish`, `parallelToolCalls`, and `clock` and
`generateId` for reproducible tests. `protocol` selects how tool calls are read;
`'native'` is the default, and `@johnhenry/aimatey-tool-protocols` adds text and
code protocols. `createRunTools()` and `registerToolProtocol()` are exported by
`@johnhenry/aimatey-core`.

The result of a call names its toolset, as Anthropic asks for with its computer and browser tools. In a
loop of your own, `createToolResultMessage(results, extractToolCalls(response))` from
`@johnhenry/aimatey-utils` does the same.

---

### Models, stats and lifecycle

```typescript
const list = await bridge.listModels();   // null if the backend cannot list
const known = await bridge.hasModel('gpt-4');
await bridge.validateModel('gpt-4');      // throws if the backend does not list it

const stats = bridge.getStats();          // request counts, latency, errors
bridge.resetStats();

const healthy = await bridge.checkHealth();
bridge.dispose();
```

`embed(input)` runs an embedding request on backends that support embeddings,
and `useEmbed()` adds middleware to it. `removeMiddleware()` and
`clearMiddleware()` work only before the first request: the middleware stack
locks on the first call.

---

## Properties

### `frontend`

**Type:** `FrontendAdapter`

**Read-only**

The frontend adapter instance the bridge was constructed with.

---

### `backend`

**Type:** `BackendAdapter | Router`

**Read-only**

The backend adapter (or router) the bridge was constructed with.

---

### `config`

**Type:** `BridgeConfig`

**Read-only**

The resolved bridge configuration.

---

### `getMiddleware()` / `getStreamingMiddleware()`

There is no `middlewares` property. The registered middleware is read back through
methods instead:

```typescript
bridge.getMiddleware();          // readonly Middleware[]
bridge.getStreamingMiddleware(); // readonly StreamingMiddleware[]
```

---

## Types

### `BridgeConfig`

Configuration options for Bridge, passed as the third constructor argument.

```typescript
interface BridgeConfig {
  /** Enable debug mode with detailed logging (default: false) */
  debug?: boolean;

  /** Global request timeout in milliseconds (default: 30000) */
  timeout?: number;

  /** Maximum retries for transient failures (default: 0) */
  retries?: number;

  /** Default model to use if the request does not specify one */
  defaultModel?: string;

  /** Router configuration, when the backend is a Router */
  routerConfig?: Partial<RouterConfig>;

  /** Add a request ID to metadata if not present (default: true) */
  autoRequestId?: boolean;

  /** Custom configuration options */
  custom?: Record<string, unknown>;
}
```

---

### `RequestOptions`

Per-request overrides, passed as the second argument to `chat()` and `chatStream()`.

```typescript
interface RequestOptions {
  /** Request timeout in milliseconds */
  timeout?: number;

  /** AbortSignal for request cancellation */
  signal?: AbortSignal;

  /** Backend override, by registered name (router only) */
  backend?: string;

  /** Changes the text of the answer, before the frontend converts it */
  transformText?: (text: string) => string;

  /** Streams only: the text for an error that goes to the client */
  describeError?: (error: Error) => string;

  /** Additional metadata merged into `metadata.custom` */
  metadata?: Record<string, unknown>;

  /** Skip middleware execution for this request (default: false) */
  skipMiddleware?: boolean;

  /** Custom request options */
  custom?: Record<string, unknown>;
}
```

#### Changing the text of an answer

`transformText` runs after all middleware and before the frontend converts the answer, so it
works the same with every frontend. `chat()` gives it the whole text, `chatStream()` the text of
each chunk:

```typescript
for await (const chunk of bridge.chatStream(request, {
  transformText: (text) => text.replaceAll('—', '-'),
})) {
  // ...
}
```

- **It is not a safe filter for a stream.** A chunk can end in the middle of a word, so
  `text.replace('secret', '***')` misses a word that comes in two chunks. A filter has to hold text
  back until the word is whole, or work on the answer of `chat()`.
- Tool calls, their arguments, and reasoning are not changed.
- Middleware and bridge events, for example for a cache or a log, get the text from before the
  change.
- `raw`, the answer of the provider, is left out, because it has the old text in it. So are the
  [citations](/aimatey/packages/backend#citations) of Claude.
- The function must return a string. Anything else, also a promise, fails the request.

`transformChunk` of `createChatHandler()` for Next.js uses it, so the same rules apply there, also
for a request with `stream: false`. Before `aimatey-react-nextjs` 0.4.0, `transformChunk` was not
called with the OpenAI, Anthropic and Ollama frontends. With the Mistral frontend it got the whole
event (`data: {...}`), so a function that parses it has to be changed. With `stream: false` it was
not called.

With the Gemini and Generic frontends, `createChatHandler()` needs
[`toRequest`](/aimatey/packages/http#nextjs-requests).

#### The text of an error in a stream

`chatStream()` gives an error to the client in the stream, with the full text of the provider. That text
can name your accounts and servers. `describeError` (since `aimatey-core` 0.15.0) gets the full error and
returns the text to send instead:

```typescript
import { toUserMessage } from '@johnhenry/aimatey-errors';

const stream = bridge.chatStream(request, {
  describeError: (error) => {
    console.error(error);
    return toUserMessage(error);
  },
});
```

`chat()` does not use it, because it throws the error. The HTTP handlers and `createChatHandler()` set it
themselves; see [What clients see of an error](/aimatey/packages/http#what-clients-see-of-an-error).

#### Per-request backend selection

`backend` picks a specific backend for one request, by the name it was registered
under. It only applies when the bridge's backend is a `Router` - with a single
backend adapter there is no routing to override and the option is ignored.

```typescript
const router = new Router({ routingStrategy: 'explicit', defaultBackend: 'openai' });
router.register('openai', new OpenAIBackendAdapter({ apiKey: process.env.OPENAI_API_KEY }));
router.register('anthropic', new AnthropicBackendAdapter({ apiKey: process.env.ANTHROPIC_API_KEY }));

const bridge = new Bridge(new OpenAIFrontendAdapter(), router);

// Routed by the router's configured strategy
await bridge.chat({ model: 'gpt-4', messages });

// Forced to Anthropic for this request only
await bridge.chat({ model: 'gpt-4', messages }, { backend: 'anthropic' });
```

The bridge writes the override onto `metadata.custom.backend`, which is the channel
the router reads its explicit routing decision from. It is applied last, so it takes
precedence over a `metadata.custom.backend` already present on the request and over a
`backend` key passed through `options.metadata`.

A name that is not registered is rejected up front with an `AdapterError` carrying
`ErrorCode.ROUTING_FAILED`, so a typo cannot be served by a different provider:

```typescript
await bridge.chat(request, { backend: 'antropic' });
// AdapterError: Requested backend 'antropic' is not registered.
//               Registered backends: openai, anthropic
```

A backend that *is* registered but is currently unhealthy or has an open circuit
breaker is not an error - the router's normal fallback applies.

---

### `BridgeEventType`

The event names accepted by `on()` / `off()` / `once()`. (`BridgeEvent` is a
different thing - the interface describing an event object.)

```typescript
type BridgeEventType =
  | 'request:start'
  | 'request:success'
  | 'request:error'
  | 'request:cancelled'
  | 'stream:start'
  | 'stream:chunk'
  | 'stream:complete'
  | 'stream:error'
  | 'backend:selected'
  | 'backend:failover'
  | 'middleware:executed';
```

`request:cancelled`, `stream:chunk` and `middleware:executed` are not emitted.

---

## Error Handling

Bridge can throw the following errors:

Every error thrown by a bridge derives from `AdapterError`, which carries a
machine-readable `code`, a `category`, and an `isRetryable` flag.

### `ProviderError`

Thrown when the provider API returns an error response.

```typescript
import { AdapterError, ProviderError } from '@johnhenry/aimatey-errors';

try {
  await bridge.chat(request);
} catch (error) {
  if (error instanceof ProviderError) {
    console.log('Provider failed:', error.provenance.backend);
    console.log('Code:', error.code);
    console.log('Message:', error.message);
  } else if (error instanceof AdapterError) {
    console.log('Adapter error:', error.code, error.category);
  }
}
```

### `ValidationError`

Thrown when request validation fails. The per-field detail lives on
`validationDetails`.

```typescript
import { ValidationError } from '@johnhenry/aimatey-errors';

try {
  await bridge.chat(invalidRequest);
} catch (error) {
  if (error instanceof ValidationError) {
    console.log('Validation failed:', error.validationDetails);
  }
}
```

### Timeouts

There is no `TimeoutError` class. A timeout surfaces as an `AdapterError` whose
code is `CONNECTION_TIMEOUT` (the network call timed out) or `PROVIDER_TIMEOUT`
(the provider reported a timeout, or the deadline of `AbortSignal.timeout()` passed).

```typescript
import { AdapterError, ErrorCode } from '@johnhenry/aimatey-errors';

const bridge = new Bridge(frontend, backend, { timeout: 5000 });

try {
  await bridge.chat(request);
} catch (error) {
  if (
    error instanceof AdapterError &&
    (error.code === ErrorCode.CONNECTION_TIMEOUT || error.code === ErrorCode.PROVIDER_TIMEOUT)
  ) {
    console.log('Request timed out after 5s');
  }
}
```

---

## Advanced Usage

### Custom Backend Adapter

```typescript
import type {
  BackendAdapter,
  AdapterMetadata,
  IRChatRequest,
  IRChatResponse
} from '@johnhenry/aimatey-types';

class CustomBackend implements BackendAdapter {
  readonly metadata: AdapterMetadata = {
    name: 'custom',
    version: '1.0.0',
    provider: 'Custom',
    capabilities: {
      streaming: true,
      multiModal: false,
      systemMessageStrategy: 'in-messages',
      supportsMultipleSystemMessages: true
    }
  };

  fromIR(request: IRChatRequest): unknown {
    return request;
  }

  toIR(_response: unknown, originalRequest: IRChatRequest): IRChatResponse {
    return {
      message: { role: 'assistant', content: 'Custom response' },
      finishReason: 'stop',
      usage: { promptTokens: 5, completionTokens: 5, totalTokens: 10 },
      metadata: originalRequest.metadata
    };
  }

  async execute(request: IRChatRequest): Promise<IRChatResponse> {
    return this.toIR(null, request);
  }

  async *executeStream(request: IRChatRequest) {
    yield { type: 'start' as const, sequence: 0, metadata: request.metadata };
    yield { type: 'content' as const, sequence: 1, delta: 'Custom' };
    yield { type: 'done' as const, sequence: 2, finishReason: 'stop' as const };
  }
}

const bridge = new Bridge(
  new OpenAIFrontendAdapter(),
  new CustomBackend()
);
```

---

### Middleware Stack

```typescript
import {
  createLoggingMiddleware,
  createCachingMiddleware,
  createRetryMiddleware,
  createCostTrackingMiddleware
} from '@johnhenry/aimatey-middleware';

const bridge = new Bridge(frontend, backend);

// Add middleware in order
bridge
  .use(createLoggingMiddleware({ level: 'info' }))
  .use(createRetryMiddleware({ maxAttempts: 3 }))
  .use(createCachingMiddleware({ ttl: 3_600_000, unidentified: 'share' })) // ms; single-user
  .use(createCostTrackingMiddleware({ dailyThreshold: 100 }));
```

---

## See Also

- [Router API](/aimatey/api/router) - Multi-backend routing
- [Middleware API](/aimatey/api/middleware) - Middleware reference
- [Error Handling](/aimatey/api/errors) - Error types
- [Tutorial: Simple Bridge](/aimatey/tutorials/beginner/simple-bridge) - Getting started
- [Examples](https://github.com/johnhenry/aimatey/tree/main/packages/aimatey-docs/examples/01-basics) - Code examples
