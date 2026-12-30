---
title: "Embedders"
description: "The bundled xenova and Ollama adapters, and recipes for an HTTP embedding API, a browser and a configurable Ollama server."
sidebar:
  order: 2
---

An embedder is any `(text: string) => number[] | Promise<number[]>`. The library
calls it once per segment, one after another, and once more per emitted chunk.
Return vectors of one length for a whole run, and throw when something fails: an
empty or short vector is accepted and moves the boundaries without any error.

## Bundled adapters

| Import | Needs | Model and server |
| --- | --- | --- |
| `@johnhenry/semantic-chunker/embed/xenova` (`embed`) | `@xenova/transformers`, Node | `Supabase/gte-small`, in process. Reads `HF_ACCESS_TOKEN` |
| `@johnhenry/semantic-chunker/embed/xenova` (`xenova()`) | a transformers library you pass in; Node or browser | your `model`, default `Supabase/gte-small` |
| `@johnhenry/semantic-chunker/embed/ollama` (`embed`) | `ollama`; Node or browser | `nomic-embed-text:latest` at `http://localhost:11434` |

The Ollama adapter's host and model are fixed in the module; it does not read
`OLLAMA_HOST`. For another server or model, write the function yourself as
below. See [peer ranges](/semantic-chunker/strategies/#embedding-adapters) for
the install commands.

## An HTTP embedding API

For an API shaped like OpenAI's `/v1/embeddings`:

```javascript
const embed = async (text) => {
  const res = await fetch("https://your-embedding-api.example/v1/embeddings", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.EMBEDDING_API_KEY}`,
    },
    body: JSON.stringify({ model: "your-model", input: text }),
  });
  if (!res.ok) throw new Error(`embedding request failed: ${res.status}`);
  const { data } = await res.json();
  return data[0].embedding;
};
```

Keep the key on a server. Code that runs in a browser cannot hold it.

## transformers.js in a browser

`xenova()` takes the library you already imported, so your bundler or CDN
decides where it comes from.

```javascript
import semantic from "@johnhenry/semantic-chunker";
import { xenova } from "@johnhenry/semantic-chunker/embed/xenova";
import { pipeline } from "@huggingface/transformers";

const embed = xenova({
  transformers: pipeline,
  model: "Xenova/all-MiniLM-L6-v2",
  pipelineOptions: {
    progress_callback: (event) => console.log(event.status, event.file),
  },
});

const chunker = semantic({ embed, zScoreThreshold: 1 });
```

`xenova()` throws a `TypeError` if `transformers` has no `pipeline` function.
The model loads on the first call to `embed` and is reused after that. Pass the
whole module (`import * as transformers`) if you also set `accessToken`.

## Ollama, with your own host and model

Start the server with `ollama serve` and pull the model first.

```javascript
const embed = async (prompt) => {
  const res = await fetch("http://localhost:11434/api/embeddings", {
    method: "POST",
    body: JSON.stringify({ model: "nomic-embed-text:latest", prompt }),
  });
  if (!res.ok) throw new Error(`Ollama returned ${res.status}`);
  return (await res.json()).embedding;
};
```

This needs no `ollama` package, so it also works in a browser if the server
allows the page's origin (`OLLAMA_ORIGINS`).
