---
title: Router and presets
description: Pick the English, multilingual or typed-decisions checkpoint by language and task with laya-router, and use the ready-made question sets and email cleaning in laya-presets.
sidebar:
  order: 6
---

## Router

```bash
npm install @johnhenry/laya-router @johnhenry/backend-mlx   # or @johnhenry/backend-webgpu
```

`route` decides which checkpoint fits a state without loading anything:

```ts
import { Router } from "@johnhenry/laya-router";

const router = new Router({ mlxRepos: true });

const d = router.route("Mein Konto wurde diesen Monat zweimal belastet, bitte erstatten Sie die Abbuchung.");
console.log(d.model, d.repo); // multilingual aac6fef/laya-multilingual-mlx
console.log(d.reason);
console.log(d.detection);     // script, language, is_english, …
```

`predict` routes, loads the checkpoint if needed, and adds `routing` to the result:

```ts
import { Router } from "@johnhenry/laya-router";
import { routerQuestions, routerState } from "@johnhenry/laya-presets";

const router = new Router({ mlxRepos: true, loadOptions: { dtype: "f16" } });
const r = await router.predict(routerState("Refactor this function to remove the recursion."), routerQuestions());
console.log(r.routing.model, r.answers);
router.unload();
```

### Which repos it loads

Set `mlxRepos: true`. Without it the router uses `DEFAULT_MODELS`, the upstream PyTorch bundle `convaiinnovations/laya`, which laya-js reads but has not verified. `STANDALONE_MODELS` (`standaloneRepos: true`) lists the same upstream checkpoints in their own repos. `MLX_MODELS` are the `aac6fef/*-mlx` checkpoints that laya-js is tested on.

### How it decides

In order of precedence:

1. `{ model }`: `"english"`, `"multilingual"`, `"typed-decisions"` or an alias in `ALIASES`;
2. `{ task }`: for example `"typed_decisions"`;
3. a typed-decisions workflow, only with `autoTaskDetection: true`: the question ids must match one of `TYPED_DECISION_WORKFLOWS` exactly;
4. `{ lang }`;
5. the script and language detected in the state ([`langdetect-lite`](/laya-js/libraries/#johnhenrylangdetect-lite));
6. the `default` model (`"english"`) for text with no letters.

### Loading and memory

| member | |
|---|---|
| `load(name)` | the agent for a model, built on first use; concurrent calls share one build |
| `preload(names?)` | build ahead of time and raise `maxLoaded` to keep them |
| `attach(name, agent)` | use an agent you already have; the router never disposes it |
| `unload(name?)` | free one model, or all |
| `loaded` | resident models, least recently used first |

`maxLoaded` is 1 by default, so switching language reloads a checkpoint. `loadOptions` is passed to every `load`.

## Presets

```bash
npm install @johnhenry/laya-presets
```

Each function returns a fresh object of questions, with laya-mlx's exact wording. The instructions name a state field, and from 0.2.0 a matching builder makes that state:

| questions | ids | state |
|---|---|---|
| `triageQuestions()` | `intent`, `is_urgent`, `frustration`, `refund_requested`, `churn_risk` | `triageState(text)` gives `{ message }` |
| `guardQuestions()` | `jailbreak`, `prompt_injection`, `sensitive_data`, `harm_severity`, `topic` | `guardState(text)` gives `{ prompt }` |
| `moderationQuestions()` | `toxic`, `harassment`, `threat`, `spam`, `severity` | `moderationState(text)` gives `{ post }` |
| `routerQuestions()` | `difficulty`, `domain`, `needs_tools`, `is_sensitive` | `routerState(text)` gives `{ request }` |
| `emailQuestions(categories?)` | `category`, `is_spam`, `is_phishing`, `urgency`, `needs_reply` | `emailState(subject, body, options?)` |

```ts
import { load } from "@johnhenry/laya";
import { moderationQuestions, moderationState } from "@johnhenry/laya-presets";

const agent = await load("aac6fef/laya-mlx");
const result = await agent.predict(moderationState("Buy followers now!!!"), moderationQuestions());
console.log(result.answers.spam!.noul);
agent.dispose();
```

### Email

`emailState` builds `{ subject, body, from, ... }` and cleans the body first. `cleanEmailBody(body, maxChars = 3000)` removes quoted history, `>` lines, late signatures and disclaimer sentences.

```ts
import { EMAIL_CATEGORIES, emailQuestions, emailState } from "@johnhenry/laya-presets";

const body = "Please refund the duplicate charge.\n\nOn Tue, Mar 4, 2025 Support <support@example.com> wrote:\n> Which invoice?";
const state = emailState("Duplicate charge", body, { sender: "jane@example.com" });
console.log(state); // { subject: "Duplicate charge", body: "Please refund the duplicate charge.", from: "jane@example.com" }

// Keep the body as it is, or add fields of your own.
emailState("Duplicate charge", body, { clean: false, extra: { account: "A-42" } });

// Your own categories replace EMAIL_CATEGORIES.
emailQuestions({ ...EMAIL_CATEGORIES, legal: "contracts and data requests" });
```
