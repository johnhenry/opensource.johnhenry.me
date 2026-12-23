---
title: "CLI reference"
description: "Every objectify command with arguments, formats, and examples — plus how the @johnhenry/objectify-cli npm package delivers the Rust binary."
sidebar:
  order: 2
---

## CLI reference

Run `objectify --help` or `objectify <command> --help` for built-in documentation including examples. Every command has a `--help` flag with a description, per-argument docs, format reference, and examples.

### How the npm package works

`npm install -g @johnhenry/objectify-cli` does not compile anything — objectify
is a Rust binary, and `@johnhenry/objectify-cli` is a thin Node.js shim
(`bin/objectify.js`) that detects your OS/CPU when it runs and delegates
to a prebuilt binary shipped in one of six tiny per-platform packages,
installed automatically as `optionalDependencies` (the same pattern used by
`esbuild`, `@swc/core`, and `turbo`):

| Platform | Package |
|---|---|
| macOS, Apple Silicon | `@johnhenry/objectify-cli-darwin-arm64` |
| macOS, Intel | `@johnhenry/objectify-cli-darwin-x64` |
| Linux, x64 (glibc) | `@johnhenry/objectify-cli-linux-x64` |
| Linux, x64 (musl, e.g. Alpine) | `@johnhenry/objectify-cli-linux-x64-musl` |
| Linux, arm64 (glibc) | `@johnhenry/objectify-cli-linux-arm64` |
| Windows, x64 | `@johnhenry/objectify-cli-win32-x64` |

No postinstall script runs and no binary is downloaded over the network at
install time — npm's own `os`/`cpu`-based optional-dependency filtering picks
the right package, and the compiled binary ships inside its tarball like any
other npm package asset. There is no arm64 musl build yet
([issue #22](https://github.com/johnhenry/objectify/issues/22)).

Before it runs the binary, the shim compares its SHA-256 with the value in the
package's `checksums.json` and refuses to run it if they differ. Set
`OBJECTIFY_BINARY_PATH` to run a binary you built yourself; that path is not
checksummed.

If you'd rather build from source or need a platform not listed above, see
[Installation](/objectify/#installation) for the `cargo build --release`
path.

| Command | Description |
|---------|-------------|
| `init` | Create `.objectify/` in cwd or `~/.objectify/` globally |
| `create` | Create a new object, optionally with a class and expiry |
| `destroy` | Permanently delete an object and its history |
| `inspect` | Show object metadata as JSON |
| `list` | List objects with optional filters |
| `classes` | List available classes with language and object count |
| `classes <name>` | Describe methods on a specific class |
| `use … get` | Read current state (or a pinned version) |
| `use … set` | Replace state entirely |
| `use … help` | List available methods on the object's class |
| `use … <method>` | Call a class method |
| `log` | Version history for an object |
| `diff` | RFC 6902 JSON Patch between two versions |
| `rewind` | Restore to a previous version (non-destructive) |
| `fork` | Copy an object into a new independent object |
| `gc` | Delete all expired objects |
| `skill install` | Write the objectify agent skill (`SKILL.md`) to a skills directory |

There is no `--version` flag. Use `npm ls -g @johnhenry/objectify-cli` to see the installed version.

### `objectify init`

```sh
objectify init             # creates .objectify/ in cwd
objectify init --global    # creates ~/.objectify/
```

### `objectify create`

```sh
objectify create [description] [--class=ClassName] [--expire=<duration>] [--allow-unsandboxed-python]
```

Creates a new object and prints its short ID as a JSON string.

```sh
objectify create
# → "a1b2"

objectify create "sprint tasks" --class=TaskList
# → "3fa8"

objectify create "temp flags" --expire=7d
# → "cc01"
```

Expiry format: `s`, `m`, `h`, `d`, `w` — e.g. `30s`, `15m`, `2h`, `7d`, `2w`.

`create` does not check that the class exists: a misspelled `--class` name still creates an object. An object with a Python class needs `--allow-unsandboxed-python`.

### `objectify destroy`

```sh
objectify destroy <id>
```

Permanently deletes the object and all its version history (CASCADE delete). Irreversible — use `objectify gc` for bulk expiry cleanup instead.

### `objectify inspect`

```sh
objectify inspect <id>
```

```json
{
  "id": "3fa8c291d6b0...",
  "shortId": "3fa8",
  "class": "TaskList",
  "description": "sprint tasks",
  "versions": 4,
  "createdAt": "2025-03-10T14:22:00Z",
  "expiresAt": null
}
```

### `objectify list`

```sh
objectify list [options]
```

| Option | Description |
|--------|-------------|
| `--class=ClassName` | Filter by class |
| `--expired` | Include expired objects (hidden by default) |
| `--since=<date\|duration>` | Created on or after (ISO date or relative: `2d`, `1w`) |
| `--limit=N` | Default 50 |
| `--offset=N` | For pagination |
| `--json` | Force JSON output |

When stdout is a TTY, outputs a human-readable table. Otherwise (pipe, redirect, `--json`), outputs a JSON array.

```text
ID      CLASS       DESCRIPTION            VER  CREATED          EXPIRES
3fa8    TaskList    sprint tasks           4    2 hours ago      never
cc01    -           temp flags             1    5 mins ago       in 7 days
a1b2    Memory      project memory         12   3 days ago       never
```

### `objectify use <id> get`

```sh
objectify use <id> get [--at=<version>]
```

Returns the current state as JSON. `--at` accepts a version number. Write it with the equals sign: `--at 2`, with a space, is ignored and returns the latest state.

```sh
objectify use 3fa8 get
# → {"tasks": [{"id": "9a3f...", "title": "write tests", "done": false, ...}]}

objectify use 3fa8 get --at=1
# → null
```

### `objectify use <id> set`

```sh
objectify use <id> set <json>
```

Full replacement. Writes a new version and prints `{"ok": true}`. It validates against the class schema if one is stored; see [Schema validation](#schema-validation).

```sh
objectify use a1b2 set '{"count": 42}'
```

> **Note:** `set` is always a complete replacement — there is no merge. Read state first if you need to patch a field.

### `objectify use <id> <method>`

```sh
objectify use <id> <method> [input]
```

Calls a method defined on the object's class. Requires Deno (TypeScript) or Python 3 (Python). For a Python class, add `--allow-unsandboxed-python` before the method name:

```sh
objectify use <id> --allow-unsandboxed-python <method> [input]
```

Input can be provided in any of the following forms — all produce the same result:

```sh
# Positional JSON
objectify use 3fa8 add '{"title": "write tests"}'

# Full JSON via flag
objectify use 3fa8 add --parameter '{"title": "write tests"}'
objectify use 3fa8 add -p '{"title": "write tests"}'

# Key-value pairs (value is JSON-parsed; falls back to string)
objectify use 3fa8 add --parameter:title "write tests"
objectify use 3fa8 add -p:title "write tests"

# Multiple key-value pairs merged into one object
objectify use 3fa8 add -p:title "write tests" -p:priority 1 -p:done false
```

Values in `-p:key VALUE` are JSON-parsed first — numbers, booleans, arrays, and objects all work. Anything that isn't valid JSON is passed through as a plain string.

```sh
objectify use 3fa8 pending
# → [{"id": "9a3f...", "title": "write tests", "done": false, ...}]
```

### `objectify log`

```sh
objectify log <id>
```

```text
VERSION  METHOD    AT
1        create    3 days ago
2        add       2 days ago
3        complete  1 hour ago
4        add       5 mins ago
```

When piped, outputs a JSON array: `[{"version": 1, "method": "create", "at": "..."}]`.

### `objectify diff`

```sh
objectify diff <id> <v1> <v2>
```

RFC 6902 JSON Patch output between two versions.

```sh
objectify diff 3fa8 2 3
# → [{"op": "add", "path": "/tasks/1", "value": {...}}]
```

### `objectify rewind`

```sh
objectify rewind <id> <version>
```

Restores state to a previous version. Non-destructive — writes a new version record. History is never deleted.

```sh
objectify rewind 3fa8 2
# → {"rewoundTo": 2, "newVersion": 5}
```

### `objectify fork`

```sh
objectify fork <id> [--at=<version>]
```

Creates a new independent object with the same state, class, description, and schema. Returns the new short ID. After forking, mutations to either object do not affect the other.

```sh
objectify fork 3fa8
# → "b9c1"

objectify fork 3fa8 --at=2
# → "d4e2"
```

### `objectify gc`

```sh
objectify gc
```

Permanently deletes all expired objects and their history. Expired objects continue to respond (with a stderr warning) until gc is run.

```json
{"deleted": 3}
```

### `objectify skill install`

```sh
objectify skill install                 # nearest .skills/skills/, else ~/.skills/skills/
objectify skill install --global        # ~/.skills/skills/
objectify skill install --path ./skills # ./skills/objectify/SKILL.md
```

Writes the `SKILL.md` embedded in the binary to an `objectify/` directory, so an agent that reads skills can discover the command.

---

## Listing classes

### `objectify classes`

```sh
objectify classes [--json]
```

Lists all classes defined in the active `.objectify/classes/` directory. Shows the class name, runtime language, filename, and how many objects are currently using each class. When stdout is a TTY, outputs a table; otherwise JSON.

```text
NAME                 LANG         OBJECTS  FILE
Counter              Python       0        Counter.py
Memory               Python       1        Memory.py
Memory               TypeScript   1        Memory.ts
TaskList             TypeScript   2        TaskList.ts
```

If both a `.ts` and `.py` file exist for the same class name, both are listed — but TypeScript takes precedence at runtime.

```sh
# Find all objects using a specific class
objectify list --class=TaskList

# JSON output for scripting
objectify classes --json | jq '.[].name'
```

Classes are discovered by filename at runtime — drop a `.ts` or `.py` file in `classes/` and it's immediately available. No registration or restart needed.

---

## Writing classes

Classes live in `.objectify/classes/` or `~/.objectify/classes/`. The filename is the class name. If both a `.ts` and a `.py` file exist for the same name, TypeScript takes precedence.

objectify supports two runtimes:

| Feature | TypeScript (Deno) | Python 3 |
|---------|-------------------|----------|
| Runtime | `deno run` | `python3` / `python` |
| Sandboxed | Yes (`class.json` for permissions) | No (needs `--allow-unsandboxed-python`) |
| Async methods | Yes (`async` arrow functions) | Yes (`async def`) |
| Sync methods | Yes | Yes |
| State type | `interface` / `type` | Pydantic model or `@dataclass` |
| Schema extraction | `ts-json-schema-generator` via Deno | Pydantic `model_json_schema()` |
| Dict input unpacking | No (receives raw input value) | Yes (`{"a":1}` → `method(a=1)`) |
| npm packages | `npm:package-name` imports | `pip install` as normal |

### TypeScript

A TypeScript class cannot `import` from `'objectify'`: no such module resolves when the class runs. `init` writes a `deno.json` that maps the name to an unrelated npm package, and class execution does not read that file. Declare the base class in a file of your own. Keep it outside `classes/`, so that it is not listed as a class:

```ts
// .objectify/dobase.ts
export class DoBase<T = unknown> {
  declare get: () => Promise<T>;
  declare set: (state: T) => Promise<void>;
}
```

```ts
// .objectify/classes/TaskList.ts
import { DoBase } from '../dobase.ts';

interface Task {
  id: string;
  title: string;
  done: boolean;
  createdAt: string;
}

interface TaskListState {
  tasks: Task[];
}

export default class TaskList extends DoBase<TaskListState> {
  add = async ({ title }: { title: string }) => {
    const { tasks = [] } = (await this.get()) || {};
    const task: Task = {
      id: crypto.randomUUID(),
      title,
      done: false,
      createdAt: new Date().toISOString(),
    };
    await this.set({ tasks: [...tasks, task] });
    return task;
  };

  complete = async ({ id }: { id: string }) => {
    const { tasks = [] } = (await this.get()) || {};
    await this.set({
      tasks: tasks.map((t) => (t.id === id ? { ...t, done: true } : t)),
    });
  };

  pending = async () => {
    const { tasks = [] } = (await this.get()) || {};
    return tasks.filter((t) => !t.done);
  };

  clear = async () => {
    await this.set({ tasks: [] });
  };
}
```

```sh
objectify create "sprint tasks" --class=TaskList
# → "3fa8"
objectify use 3fa8 add -p:title "write tests"
objectify use 3fa8 pending
```

**TypeScript rules:**

- Default export; class name must match the filename
- Methods must be **arrow functions assigned to class fields** (not prototype methods) — this is what makes `this` bind correctly when the runner extracts the method by name at runtime
- `this.get()` and `this.set()` are the only state accessors — injected at runtime
- A new object's state is `null`, so read it as `(await this.get()) || {}`
- A call with no input passes `null`, so a parameter default such as `({ by = 1 } = {})` does not apply. Take the input as `(input: { by?: number } | null)` and read `input?.by ?? 1`
- Return values are serialized to stdout automatically
- Throw to signal failure — objectify catches and writes to stderr
- Use `npm:package-name` for npm packages — Deno fetches them automatically

### Python

Supports both **Pydantic models** and **dataclasses** as the state type. Methods can be `async def` or plain `def`. Do not add `from __future__ import annotations` to a class file: with it, both the dataclass and the Pydantic examples below fail.

Python classes are not sandboxed, so `create` and method calls need `--allow-unsandboxed-python`. `get`, `set` and `help` do not.

```python
# .objectify/classes/TaskList.py
from objectify import DoBase
from pydantic import BaseModel
import uuid
from datetime import datetime, timezone

class Task(BaseModel):
    id: str
    title: str
    done: bool
    created_at: str

class TaskListState(BaseModel):
    tasks: list[Task] = []

class TaskList(DoBase[TaskListState]):
    async def add(self, title: str) -> Task:
        state = await self.get() or {}
        task = Task(
            id=str(uuid.uuid4()),
            title=title,
            done=False,
            created_at=datetime.now(timezone.utc).isoformat(),
        )
        tasks = [Task(**t) for t in state.get("tasks", [])]
        await self.set(TaskListState(tasks=tasks + [task]))
        return task

    async def complete(self, id: str) -> None:
        state = await self.get() or {}
        tasks = [Task(**t) for t in state.get("tasks", [])]
        await self.set(TaskListState(
            tasks=[t.model_copy(update={"done": True}) if t.id == id else t for t in tasks]
        ))

    async def pending(self) -> list[dict]:
        state = await self.get() or {}
        return [t for t in state.get("tasks", []) if not t["done"]]
```

If `TaskList.ts` and `TaskList.py` both exist, the TypeScript one runs, so keep only one of them.

Using `dataclasses` instead of Pydantic:

```python
# .objectify/classes/Counter.py
from objectify import DoBase
from dataclasses import dataclass, field

@dataclass
class CounterState:
    value: int = 0
    history: list[int] = field(default_factory=list)

class Counter(DoBase[CounterState]):
    async def increment(self, by: int = 1) -> int:
        state = await self.get() or {}
        new_val = state.get("value", 0) + by
        hist = state.get("history", [])
        await self.set(CounterState(value=new_val, history=[*hist, new_val]))
        return new_val

    async def reset(self) -> None:
        await self.set(CounterState())
```

```sh
objectify create "hits" --class=Counter --allow-unsandboxed-python
# → "7c2d"
objectify use 7c2d --allow-unsandboxed-python increment -p:by 5
# → 5
objectify use 7c2d --allow-unsandboxed-python reset
```

**Python rules:**

- Class name must match the filename
- Methods can be `async def` or plain `def` — both work
- `await self.get()` returns the raw state as a plain dict (not a typed model), or `None` for a new object; deserialize as needed
- `await self.set(obj)` accepts a Pydantic model, dataclass, or plain dict — all serialized to JSON automatically
- A method may return a model, but not a list of models: return a list of dicts (`model_dump()`)
- **Dict inputs are unpacked as keyword arguments**: passing `'{"title": "x"}'` calls `add(title="x")`, so method signatures use named parameters directly
- Scalar inputs (strings, numbers) are passed positionally
- Raise an exception to signal failure

### Calling methods with input

The same call works identically regardless of whether the class is TypeScript or Python:

```sh
# All four of these are equivalent
objectify use 3fa8 add '{"title": "write tests"}'
objectify use 3fa8 add --parameter '{"title": "write tests"}'
objectify use 3fa8 add -p:title "write tests"
objectify use 3fa8 add --parameter:title "write tests"

# Multiple key-value pairs
objectify use 3fa8 add -p:title "write tests" -p:priority 1

# No input
objectify use 3fa8 pending
```

---

## Schema validation

:::caution
In version 0.0.2, do not rely on schema validation. No schema was stored for any TypeScript or Python class we tried, including the ones on this page, so writes were not validated. Validate input in your class methods.
:::

When you `objectify create --class=TaskList`, objectify runs a one-time schema extraction. If it produces a JSON Schema, it is stored in the database, and every later `set` (direct or via method) is validated against it before writing. If it fails, `create` still succeeds, with no schema and no error.

**TypeScript:** uses `ts-json-schema-generator` (fetched by Deno automatically) to derive the schema from the `DoBase<T>` generic parameter.

**Python:** walks `__orig_bases__` to find `DoBase[StateType]`, then calls `model_json_schema()` for Pydantic v2, `schema()` for Pydantic v1, or `TypeAdapter(StateType).json_schema()` for dataclasses. Schema extraction is best-effort and skipped silently if Pydantic is not installed.

The schema is extracted only at `create`. Changing the class file later does not change the stored schema.

---

## Class permissions

**TypeScript classes** run inside Deno's permission sandbox. By default only the classes directory and Deno cache are readable, and only the three `OBJECTIFY_*` variables the runner uses are visible. To grant additional permissions, place a `class.json` sidecar file next to the `.ts` file:

```json
{
  "net": ["api.openai.com"],
  "read": ["$HOME/documents"],
  "write": ["$TMPDIR/scratch"]
}
```

All fields are optional. Absent = denied. `true` grants the Deno wildcard for that permission.

In version 0.0.2, adding an `env` key removes the `net`, `read` and `write` grants in the same file, and `"env": true` grants nothing. Use `env` only in a class that needs no other grant, and give it a list of names.

| Field | Type | Effect |
|-------|------|--------|
| `net` | `true` \| `["host", ...]` | Network access |
| `read` | `true` \| `["/path", ...]` | Filesystem reads |
| `write` | `true` \| `["/path", ...]` | Filesystem writes |
| `env` | `true` \| `["VAR", ...]` | Environment variables |
| `run` | `true` \| `["binary", ...]` | Subprocess execution |
| `sys` | `["osRelease", ...]` | System info |

**Python classes** run as a normal Python subprocess with no sandboxing: full filesystem, network and process access. That is why `create` and method calls require `--allow-unsandboxed-python`. `class.json` is ignored for Python classes.

### Path tokens

| Token | Expands to |
|-------|-----------|
| `$HOME` | User's home directory |
| `$CWD` | Directory where objectify was invoked |
| `$OBJECTIFY_DIR` | Active `.objectify/` directory |
| `$TMPDIR` | System temp directory |

---

## Security model

- TypeScript class methods run under Deno, with the permissions above.
- Schema extraction for a TypeScript class, which runs at `create --class`, always has network and environment access, whatever `class.json` says.
- Python classes are never sandboxed.
- `objectify.db` is a plain, unencrypted SQLite file. Anyone who can read it can read every version of every object.
- Each command is its own process. If two commands write to the same object at the same moment, one can fail with `UNIQUE constraint failed`. Retry it.

The [repository README](https://github.com/johnhenry/objectify#security-model) has the full list.

---

## Class introspection

You can inspect the methods available on any class:

```sh
objectify classes TaskList
# Class: TaskList (TypeScript)
#
#   METHOD    PARAMETERS  RETURNS     ASYNC
#   add       { title }   -           yes
#   complete  { id }      -           yes
#   pending   ()          -           yes
#   clear     ()          -           yes
```

Or from an instance directly:

```sh
objectify use 3fa8 help
```

Both produce the same output. JSON output is available via `--json` or by piping.

---

## Shell aliases

`objectify create` prints the new object's short ID as a quoted string. Strip the quotes, and put the ID in a shell alias:

```sh
ID=$(objectify create "sprint tasks" --class=TaskList | jq -r .)
alias task-list="objectify use $ID"
```

Now `task-list` behaves like its own command:

```sh
task-list add -p:title "write tests"
task-list add -p:title "fix bug"
task-list pending
task-list complete -p:id "9a3f..."
task-list help
```

For persistence across shell sessions, save the alias with a hardcoded ID in your `.zshrc` or `.bashrc`:

```sh
# objectify create "sprint tasks" --class=TaskList → "3fa8"
alias task-list="objectify use 3fa8"
```

Or use a shell function:

```sh
task-list() { objectify use 3fa8 "$@"; }
```

This pattern turns any objectify class into a standalone CLI tool with state, versioning, and history — all for free.

---
