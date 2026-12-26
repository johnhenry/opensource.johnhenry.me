---
title: "@johnhenry/aimatey-cli"
description: "The ai-matey command: a proxy server, format converters, Ollama emulation and typed decisions."
sidebar:
  order: 46
---

The package installs a command named `ai-matey`.

```bash
npm install @johnhenry/aimatey-cli
npx @johnhenry/aimatey-cli --help
```

## Commands

| Command | What it does |
|---------|--------------|
| `proxy --backend <path>` | HTTP server that accepts OpenAI, Anthropic, Gemini, Ollama or Mistral requests and routes them to your backend. Default: port 3000 on localhost. |
| `convert-request --from <format> --to <format>` | Convert a request between IR and a provider format. |
| `convert-response --format <format>` | Convert an IR response to a provider format. |
| `emulate-ollama --backend <path> <command>` | Ollama-style `run`, `pull`, `list`, `ps` and `show` over any backend. |
| `create-backend` | Generate a backend module for `proxy` and `emulate-ollama`. |
| `decide --backend <name or path> --state <state> --question <spec>` | Ask typed questions of a decision backend. |

Each command takes `--help`.

```bash
# Generate a backend module
npx @johnhenry/aimatey-cli create-backend --provider groq --output ./groq-backend.mjs

# Install the adapter that the module imports, then serve it in OpenAI format
npm install @johnhenry/aimatey-backend
npx @johnhenry/aimatey-cli proxy --backend ./groq-backend.mjs --port 3000

# Convert a saved OpenAI request to IR
npx @johnhenry/aimatey-cli convert-request --from openai --to ir --input request.json
```

The generated module needs the package of its adapter, installed where the file is.
`create-backend` prints the name of the package and the environment variables to set,
here `GROQ_API_KEY`.

A module that `create-backend` wrote before 0.3.1 does not load, because it imports
from `@johnhenry/aimatey/adapters/backend`, which does not exist. Generate it again.

When a client disconnects from the proxy, the request to the provider is stopped.

## Who can use the proxy

The proxy sends requests with your API key, so since 0.3.0 it refuses callers
that you did not allow:

- **Web pages.** A page of any origin gets a 403. Allow yours with
  `--cors-origin`. `--cors-origin '*'` allows every website that you visit, which
  was the behaviour before 0.3.0.
- **Other host names.** The proxy answers to `localhost`, IP addresses and the
  value of `--host`. Add another name, such as one in a Docker network, with
  `--allowed-host`.

Both options can be repeated. SDKs, curl and scripts need neither, as long as
they use one of those names.

```bash
npx @johnhenry/aimatey-cli proxy --backend ./groq-backend.mjs --cors-origin http://localhost:5173
npx @johnhenry/aimatey-cli proxy --backend ./groq-backend.mjs --host 0.0.0.0 --allowed-host ai-proxy
```

The proxy has no login. With `--host 0.0.0.0`, everyone who can reach the port
can use your key.

## See Also

- [Decisions guide](/aimatey/guides/decisions)
- [All Packages](/aimatey/api/all-packages)
