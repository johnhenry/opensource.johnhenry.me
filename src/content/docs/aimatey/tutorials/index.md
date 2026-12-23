---
title: "Tutorials"
description: "Guided tutorials for learning aimatey, from a simple bridge to a production chat API."
sidebar:
  order: 20
---

Learn aimatey through hands-on tutorials, progressing starting with the basics.

## Beginner Tutorials

Perfect for getting started with aimatey fundamentals:

### [01 - Simple Bridge](/aimatey/tutorials/beginner/simple-bridge)
Build your first Bridge connecting OpenAI format to Anthropic's Claude. Learn the core concept of frontend and backend adapters.

**You'll learn:**
- What a Bridge is and why it's useful
- How to configure frontend and backend adapters
- Making your first AI request
- Understanding the response format

**Time:** 10 minutes

---

### [02 - Using Middleware](/aimatey/tutorials/beginner/using-middleware)
Add logging, caching, and retry middleware to make your Bridge production-ready.

**You'll learn:**
- What middleware is and how it works
- Adding logging to track requests
- Implementing caching to reduce costs
- Retry logic for resilience

**Time:** 15 minutes

---

### [03 - Multi-Provider Routing](/aimatey/tutorials/beginner/multi-provider)
Use the Router to automatically switch between multiple AI providers.

**You'll learn:**
- What the Router is and when to use it
- Setting up multiple backend providers
- Implementing round-robin load balancing
- Automatic failover on errors

**Time:** 20 minutes

---

### [04 - Building a Chat API](/aimatey/tutorials/beginner/building-chat-api)
Create a production-ready HTTP API server with Express and aimatey.

**You'll learn:**
- Setting up an Express server
- Handling chat endpoints
- Streaming responses
- Error handling and validation

**Time:** 25 minutes

---

## Learning Path

We recommend following the tutorials in order:

```mermaid
graph TD
    A[01 - Simple Bridge] --> B[02 - Using Middleware]
    B --> C[03 - Multi-Provider Routing]
    C --> D[04 - Building a Chat API]
```

## Prerequisites

Before starting these tutorials, you should have:

- **Node.js 18+** installed
- **npm or yarn** package manager
- Basic **TypeScript/JavaScript** knowledge
- At least one **AI provider API key** (OpenAI, Anthropic, etc.)

## Getting Help

If you get stuck:

1. Check the [API Reference](/aimatey/api)
2. Browse the [Examples](/aimatey/examples)
3. Review [Integration Patterns](/aimatey/patterns)
4. Open an issue on [GitHub](https://github.com/johnhenry/aimatey/issues)

---

**Ready to start?** Begin with [Tutorial 01: Simple Bridge](/aimatey/tutorials/beginner/simple-bridge)
