---
title: "@johnhenry/aimatey-cli"
description: "The ai-matey command: a proxy server, format converters, Ollama emulation and typed decisions."
sidebar:
  order: 46
---

The package installs a command named `ai-matey`.

```bash
npm install @johnhenry/aimatey-cli
npx ai-matey --help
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
# Generate a backend module, then serve it in OpenAI format
npx ai-matey create-backend --provider groq --output ./groq-backend.mjs
npx ai-matey proxy --backend ./groq-backend.mjs --port 3000

# Convert a saved OpenAI request to IR
npx ai-matey convert-request --from openai --to ir --input request.json
```

`--version` prints `0.0.0` in the current release; check `npm ls` for the
installed version.

## See Also

- [Decisions guide](/aimatey/guides/decisions)
- [All Packages](/aimatey/api/all-packages)
