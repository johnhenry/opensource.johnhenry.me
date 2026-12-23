---
title: Questions and answers
description: The three question types laya-js accepts (choice, score and noul), how to write their criteria, and every field of the answer object.
sidebar:
  order: 2
---

`agent.predict(state, questions)` takes a **state** and an object of **questions** keyed by ids you choose. It returns one answer per id.

A string state is used as it is. Any other JSON value is serialized the way Python's `json.dumps(state, ensure_ascii=False)` would do it.

## The three types

```ts
import { load } from "@johnhenry/laya";

const agent = await load("aac6fef/laya-mlx");
const result = await agent.predict(
  { message: "I was billed twice. Please refund the duplicate today or we will cancel." },
  {
    department: {
      type: "choice",
      instructions: "Who should handle this?",
      criteria: { billing: "invoices, payments, refunds", technical: "bugs and outages", sales: "new purchases" },
    },
    urgency: {
      type: "score",
      instructions: "How urgent is this request?",
      criteria: ["not urgent", "soon", "blocking issue or hard deadline"],
    },
    wants_refund: {
      type: "noul",
      instructions: "Does the customer ask for money back?",
    },
  },
);
console.log(result.answers);
agent.dispose();
```

| type | `criteria` | the answer is |
|---|---|---|
| `choice` | required: a list of unique strings, or an object of `label: description` (`null` or `""` for no description) | one label |
| `score` | required: a list of level descriptions, lowest first | a position on that scale |
| `noul` | optional: `{ true, false }` descriptions of the two outcomes | yes or no |

`instructions` is required for every type. An object's integer-like keys (`"1"`, `"10"`) are reordered by JavaScript; pass a list when the order matters.

## The answer object

`result` has `model` (always `"laya-rl-agent"`), `answers`, and `usage` (`input_tokens`, and `output_tokens`, which is 0). Every answer has:

| field | |
|---|---|
| `type` | the question's type |
| `confidence` | 0 to 1; see below |
| `action.act_probability` | from the checkpoint's separate action head, not from the option probabilities: the softmax weight of its first output |

The other fields depend on the type:

| type | fields |
|---|---|
| `choice` | `choice`: the most likely label. `probabilities`: `{ label: p }` |
| `score` | `score`: the expected level index, a number that can fall between levels. `legend`: `{ "0": first criterion, … }`. `probabilities`: `{ "0": p, … }` |
| `noul` | `noul`: the probability of **true**. There is no `probabilities` field |

All numbers are rounded to 4 decimals, as Python's `round()` does it.

So a score answer is read like this:

```ts
import type { Answer } from "@johnhenry/laya";

/** The criterion nearest to the expected level. */
function nearestLevel(a: Answer) {
  return a.legend![String(Math.round(a.score!))];
}
```

and a yes/no answer as `answer.noul >= 0.5`, or with a stricter threshold of your own.

## What `confidence` means

- For `choice` and `score` it is 1 minus the normalized entropy of the probabilities: 0 when every option is equally likely, 1 when one option takes everything. It is **not** the probability of the winning option.
- For `noul` it is `max(noul, 1 - noul)`.

The probabilities are temperature-scaled with the values the checkpoint ships, chosen by question type and number of options. Temperatures outside 0.5 to 5 are clamped, with a warning (`load`'s `warn` option).

## Length limits

Each question is a separate row: the instructions, the options, then the state, cut to the checkpoint's `max_len`. A long state is truncated at the **end**, and each option's text is cut to 48 tokens. Questions are run in batches of `batchSize` (16).

For a choice with many options, [`predictShortlist`](/laya-js/api/#shortlists) keeps the closest ones first. For ready-made question sets, see [Router and presets](/laya-js/router-and-presets/).
