---
title: "API"
description: "Constructor options, addDocument/query and the rest of the Hashish instance API, exporting/importing/migrating an index, and storage adapters."
sidebar:
  order: 1
---

## `new Hashish(options?)`

`Hashish` is also the default export, and `createHashish(options)` is the same
as `new Hashish(options)`.

```ts
import Hashish, { createHashish } from '@johnhenry/hashish'

const hashish = createHashish({ seed: 42 })
```

| option | default | description |
| --- | --- | --- |
| `storage` | `MemoryStorage` | A `StorageAdapter` instance. Defaults to an in-process `Map`. |
| `shingleSize` | `5` | Shingle (n-gram) length. |
| `shingleUnit` | `'char'` | Shingle over characters or `'word'`s. |
| `numberOfHashFunctions` | `120` | MinHash signature length. More = more accurate similarity estimates. |
| `bucketSize` | `4` | Default rows-per-band for `query()`; smaller = higher recall / lower precision. |
| `seed` | random | Seed the hash-function generator. Set it whenever signatures outlive one instance: shared storage, a dumped `MemoryStorage`, comparing runs. |

`hashish.seed` is the seed in use, also when it was generated.

## `hashish.addDocument(id, text): Promise<void>`

Indexes a document under `id` (a string or number). Throws on an empty
document, or one too short to produce even a single shingle (e.g.
whitespace-only text under word shingling).

An id that is already indexed is replaced. Ids with the same string form (`1` and
`"1"`) are one document.

## `hashish.query({ id | text, bucketSize?, rerank?, minSimilarity?, limit? }): Promise<QueryResult[]>`

Finds candidate documents similar to the given indexed `id` or raw `text`.

- `bucketSize` overrides the instance default for this query only — LSH
  buckets are stored per signature-position, so you can loosen or tighten
  it per query without re-indexing.
- `rerank: true` re-scores every LSH candidate by **exact** Jaccard
  similarity of shingle sets (more expensive, but precise) and sorts
  results descending by `similarity`.
- `minSimilarity` (with `rerank`) drops candidates below the threshold.
- `limit` caps the number of results.

Without `rerank`, `similarity` is omitted from results — those are
unscored LSH candidates (fast, approximate, may include false positives), and
`minSimilarity` is ignored. Pass a positive `limit`; a negative one is not
rejected.

Give `id` or `text`, not both. A query by id does not return that id.

```ts
type QueryResult = { id: string | number; similarity?: number }
```

`query` rejects when neither `id` nor `text` is given (an empty `text` counts as
neither), when the `id` is not indexed, and when `bucketSize` is not between 1
and `numberOfHashFunctions`. The constructor rejects the same `bucketSize`
range, so `numberOfHashFunctions: 2` needs a `bucketSize` too (the default is
4).

## Other methods

- `hashish.getDocument(id): Promise<string | undefined>`
- `hashish.getSignature(id): Promise<number[] | undefined>` — the raw
  MinHash signature stored for `id`.
- `hashish.signature(text): number[]` — the signature of a text that is not
  indexed, synchronously.
- `hashish.hasDocument(id): Promise<boolean>`
- `hashish.removeDocument(id): Promise<void>`
- `hashish.documentIds(): Promise<DocumentId[]>`
- `hashish.size(): Promise<number>`
- `hashish.similarity(textA, textB): number` — exact Jaccard similarity,
  independent of the index.
- `hashish.estimateSimilarity(idA, idB): Promise<number>` — MinHash's
  *estimated* similarity between two indexed documents, from comparing
  their signatures (fast, approximate).
- `hashish.clear(): Promise<void>`

Also exported: `estimateSimilarity(signatureA, signatureB): number`, the
underlying pure function — the fraction of positions at which two raw
signatures agree. This is what a signature is actually useful for: a
single signature value is meaningless on its own (it's just a hash
output), but `P(signatureA[i] === signatureB[i])` equals the Jaccard
similarity of the documents it was computed from, so the agreement rate
across all positions approximates it.

Also exported: `murmurhash3_32(key, seed): number`, the 32-bit hash the
signatures are built from. It reads the low byte of each UTF-16 code unit.

The package's types are `DocumentId`, `ShingleUnit`, `HashishOptions`, `Query`,
`QueryResult`, `HashishExport`, `StorageAdapter` and `RedisLikeClient`.

## Exporting, importing, and migrating an index

```ts
// portable snapshot: works with any storage backend
// { options: { shingleSize, shingleUnit, numberOfHashFunctions, bucketSize, seed }, documents: [{ id, text }] }
const dump = await hashish.exportIndex()
const restored = await Hashish.importIndex(dump) // re-shingles + re-hashes everything

// move an existing index straight to a different storage backend
const migrated = await hashish.migrateTo(new RedisStorage(new Redis()))
```

`exportIndex()`/`importIndex()` round-trip by replaying `addDocument()` for
every document, so they work between *any* two storage backends.
The dump records the `seed`, also a generated one, so the signatures come back
identical. `migrateTo()` is shorthand for
`Hashish.importIndex(await hashish.exportIndex(), destination)`.

If you're moving between two `MemoryStorage` instances (e.g. serializing
to disk and back) and want to skip re-hashing entirely, dump the storage
itself instead:

```ts
import { MemoryStorage } from '@johnhenry/hashish'

const options = { seed: 42 } // the dump is only usable with the same seed and shingle settings
const hashish = new Hashish(options)
await hashish.addDocument(1, 'the quick brown fox jumps over the lazy dog')

const json = JSON.stringify(hashish.storage) // MemoryStorage defines toJSON()
const restoredStorage = MemoryStorage.fromJSON(JSON.parse(json))
const restored = new Hashish({ ...options, storage: restoredStorage })
```

This only round-trips into another `MemoryStorage` — it's a dump of that
adapter's internal representation, not a portable format, and it does not hold
the seed. Without the original `seed` (read it from `hashish.seed`), the restored index still answers queries by id, but a `text` query is
hashed differently and finds nothing.

A Redis-backed index doesn't need a dump: another process pointed at the same
Redis instance shares it, provided it uses the same `seed`, `shingleSize`,
`shingleUnit` and `numberOfHashFunctions`.

## Storage adapters

```ts
import { Hashish, MemoryStorage, RedisStorage } from '@johnhenry/hashish'

// default — in-process, not shared across restarts or other processes
new Hashish({ storage: new MemoryStorage() })

// share an index across processes / persist it, using any client you've already configured
import Redis from 'ioredis'
new Hashish({ seed: 42, storage: new RedisStorage(new Redis()) })
```

### `RedisStorage`

`new RedisStorage(client, prefix = 'hashish:')` is duck-typed against a minimal
`RedisLikeClient` interface (`get`, `set`, `del`, `sadd`, `srem`, `smembers`,
`keys`) rather than depending on `ioredis` directly. An `ioredis` client fits as
it is. `node-redis` names the set commands `sAdd`, `sRem` and `sMembers`, so it
needs a shim:

```ts
import { createClient } from 'redis'
import { RedisStorage, type RedisLikeClient } from '@johnhenry/hashish'

const redis = createClient()
await redis.connect()

const client: RedisLikeClient = {
  get: (key) => redis.get(key),
  set: (key, value) => redis.set(key, value),
  del: (key) => redis.del(key),
  sadd: (key, member) => redis.sAdd(key, member),
  srem: (key, member) => redis.sRem(key, member),
  smembers: (key) => redis.sMembers(key),
  keys: (pattern) => redis.keys(pattern),
}

const storage = new RedisStorage(client)
```

- Give each index its own `prefix`. Indexes on the same prefix share their
  data, and `clear()` deletes every key under it.
- `clear()` uses `KEYS`, which blocks a busy Redis server while it scans.
- One `addDocument` at the default settings is 2 `SET`s and 121 `SADD`s, not in
  a transaction.

### Writing a storage adapter

Implement `StorageAdapter` to plug in another backend (SQL, DynamoDB, etc). All
eight methods are async:

| Method | Does |
| --- | --- |
| `get(key)`, `set(key, value)`, `delete(key)`, `has(key)` | stores values (text, signatures, the id list) |
| `addToBucket(key, id)`, `removeFromBucket(key, id)` | changes one bucket's members |
| `getBucket(key)` | returns the ids in a bucket, `[]` if none |
| `clear()` | removes everything |

`addDocument` calls `addToBucket` many times at once, and several documents can
be indexed concurrently. Make each bucket change atomic (one transaction, or a
set operation in the database): reading a list and writing it back in two steps
loses members. Adding an id that is already there should not duplicate it.

## Cost

Each document takes one signature of `numberOfHashFunctions` numbers and one
bucket entry per position (120 by default), plus its text. With a network
adapter, round trips dominate.
