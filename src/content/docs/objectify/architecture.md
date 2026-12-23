---
title: "Output contract, SQLite schema & architecture"
description: "objectify's output contract, SQLite schema, and internal architecture — what the CLI guarantees and how state is stored."
sidebar:
  order: 5
---

## Output contract

- Command results on stdout are JSON, including single values: `create` and `fork` print the short ID as a quoted string. `--help` is plain text
- `list`, `log`, `classes` and `use <id> help` print a table on a terminal and JSON when piped
- `--json` forces JSON output on `list` and `classes`
- Errors from a command go to stderr as `{"error": "message"}`, with exit code 1
- Argument errors, such as an unknown subcommand, are plain text with exit code 2
- A crash in the binary exits with code 101
- Exit 0 on success
- Expired object warnings go to stderr as `{"warning": "..."}`; the operation still proceeds
- `objectify use <id> <method>` input flags (`-p`, `--parameter`, `-p:key`, `--parameter:key`) are consumed before the method is called and never passed to the class

---

## SQLite schema

```sql
CREATE TABLE objects (
  id          TEXT PRIMARY KEY,  -- random 32-char hex
  class       TEXT,
  description TEXT,
  schema      TEXT,              -- JSON Schema, nullable
  created_at  TEXT NOT NULL,
  expires_at  TEXT               -- ISO 8601, nullable
);

CREATE TABLE events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  object_id   TEXT NOT NULL REFERENCES objects(id) ON DELETE CASCADE,
  version     INTEGER NOT NULL,
  method      TEXT NOT NULL,     -- 'create' | 'set' | 'rewind' | method name
  state       TEXT NOT NULL,     -- full JSON snapshot
  created_at  TEXT NOT NULL,
  UNIQUE(object_id, version)
);
```

Every write is a full snapshot. No delta storage — history is always directly readable without reconstruction.

---

## Architecture

```text
┌─────────────────────────────────────────────┐
│                objectify (Rust)              │
│                                              │
│  CLI parsing       clap                      │
│  ID management     random hex + prefixes     │
│  SQLite            rusqlite (bundled)        │
│  Schema validation jsonschema                │
│  JSON diff         json-patch (RFC 6902)     │
│  Expiry/GC         `objectify gc`            │
│                                              │
│  ┌──────────────────┐  ┌──────────────────┐ │
│  │  TypeScript class│  │  Python class    │ │
│  │  deno run        │  │  python3         │ │
│  │  (sandboxed)     │  │  (unsandboxed)   │ │
│  └──────────────────┘  └──────────────────┘ │
└─────────────────────────────────────────────┘
```

Class subprocesses are only invoked when calling a user-defined method, and at `create --class` to read the class schema. The common agent path — `get`, `set`, `list`, `log`, `rewind`, `fork` — never starts a subprocess.

SQLite is linked statically (via `rusqlite` bundled feature). The binary has no runtime dependencies beyond optional `deno` or `python3` for class execution.

---

## License

MIT
