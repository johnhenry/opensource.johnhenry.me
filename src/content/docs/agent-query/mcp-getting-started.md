---
title: 'Your first MCP client'
description: Connect mcp-query to an MCP server, call a tool, read a resource through the cache, and watch the tool list update when the server changes.
sidebar:
  order: 1
---

This builds the smallest useful `mcp-query` client. The server is a `MockMCPServer`: a server from the official MCP SDK running in the same process, so there is nothing else to start.

## 1. Install

```sh
npm install @johnhenry/mcp-query @modelcontextprotocol/client @modelcontextprotocol/server
```

The two SDK packages are peer dependencies. `mcp-query` needs Node 26 or later.

## 2. Create the file

Create `hello-mcp.ts`:

```ts
import { MCPClient } from "@johnhenry/mcp-query";
import { MockMCPServer } from "@johnhenry/mcp-query/testing";

// An MCP server built on the official SDK, running in this process.
let reads = 0;
const server = new MockMCPServer({
  tools: [
    {
      name: "forecast",
      description: "Tomorrow's weather for a city",
      inputSchema: { type: "object", properties: { city: { type: "string" } }, required: ["city"] },
      annotations: { readOnlyHint: true },
      handler: (args) => ({ content: [{ type: "text", text: `sunny in ${args.city}` }] }),
    },
  ],
  resources: [
    {
      uri: "notes://today",
      name: "today",
      read: () => {
        reads++;
        return { text: "pack an umbrella" };
      },
    },
  ],
});

const client = new MCPClient({ servers: { weather: { transport: server.transport } } });
await client.connect();

console.log("tools:", client.listTools("weather").map((t) => t.name).join(", "));

console.log(JSON.stringify(await client.callTool("weather.forecast", { city: "Lisbon" })));

// A resource read lands in the cache under a structured query key.
const key = { kind: "resource", server: "weather", uri: "notes://today" } as const;
const result = await client.readResource("notes://today", { server: "weather", staleTime: 60_000 });
const entry = client.cache.getSnapshot(key);
console.log("cached:", entry?.data === result, "stale:", entry?.isStale, "server reads:", reads);

// When the server says its tool list changed, the client re-lists by itself.
const changed = new Promise<void>((done) => {
  const off = client.subscribeCapabilities((name, kind) => {
    if (kind === "tools") {
      off();
      done();
    }
  });
});
server.spec.tools!.push({ name: "alerts", handler: () => ({ content: [] }) });
server.notifyToolListChanged();
await changed;
console.log("tools:", client.listTools("weather").map((t) => t.name).join(", "));

await client.close();
await server.close();
```

## 3. Run it

```sh
npx tsx hello-mcp.ts
```

You should see:

```text
tools: forecast
{"content":[{"type":"text","text":"sunny in Lisbon"}]}
cached: true stale: false server reads: 1
tools: forecast, alerts
```

## What just happened

- `connect()` performed the handshake and listed the server's tools, so `listTools` is a synchronous cache read. `callTool` takes a `server.tool` name.
- The resource read is stored under a query key. `client.cache.getSnapshot(key)` returns that entry without a request, and `staleTime` says how long it counts as fresh. `readResource` itself sends a request each time you call it.
- The server sent `notifications/tools/list_changed`. The client re-listed on its own.

## A real server

Swap the transport. A local server over stdio:

```ts
import { MCPClient } from '@johnhenry/mcp-query';
import { StdioClientTransport } from '@johnhenry/mcp-query/transports';

const client = new MCPClient({
  servers: {
    fs: {
      transport: () =>
        new StdioClientTransport({ command: 'mcp-server-filesystem', args: ['/work'] }),
    },
  },
});
await client.connect();
```

For a remote server use `StreamableHTTPClientTransport` from the same entry.

## Where to go next

- [`mcp-query`](/agent-query/mcp-query/): the client, its React hooks and its other entries.
- [`mcp-gate`](/agent-query/mcp-gate/): put policy and approval in front of a server.
- [Examples](/agent-query/examples/): the graded set, including approvals and multi-server routing.
