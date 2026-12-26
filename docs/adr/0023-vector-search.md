---
title: "ADR-049: Vector Search"
version: "4.5.0"
updated: "2026-12-26"
tier: 3
---

# ADR-049: Vector Search

- **Status:** Accepted (`2026-12-26`)
- **Related:** [Vector Search](../../stack/vector-search.md),
  [research](../research/2026-12-vector-and-agent-candidates.md#vector-search),
  [ADR-048](0022-choose-a-database.md)

## Context

Projects that search by meaning had only a line about Cloudflare Vectorize. Agents tend to add a vector
database as soon as a project calls a language model.

## Decision

1. **First, decide if the project needs it.** Texts that fit in the prompt need no search, and words, names,
   and codes need the text search of the database.
2. **pgvector is the default,** in the Postgres that the project has.
3. **Cloudflare Vectorize** for code that runs only in Workers.
4. **Qdrant is the next step,** when a search with filters misses its target after tuning.
5. **Filter by customer in the query, and start without a vector index.** Seven rules are on the page.

Nothing here is required. Vector search enters a project only with a real need.

## Evidence

The research asked for proof that Neon has the current version and that the clients work with sqlx and
Prisma. On 2026-12-26:

| Question                              | Result                                                                                             |
| ------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Does Neon have pgvector 1.0?          | No. It has 0.8.7, so the template must work with both. It passed on both                           |
| Does the `pgvector` crate work?       | Yes, 0.4.2 with sqlx 0.9.1, including `halfvec`                                                    |
| Does Prisma work?                     | Prisma 7.10.1 works with an `Unsupported` column and raw queries. No template                      |
| Does a filter return all the results? | Not in 0.8.7 with an index and the default settings: 3 of 10 rows. The template fixes it           |
| When does Postgres stop being enough? | Our small trial did not reach that point. [Numbers](../../stack/vector-search.md#what-we-measured) |

`create index concurrently` inside a migration caused a deadlock when two instances started together, and
left an invalid index. The template says how to do it by hand.

## Alternatives

- **Qdrant as the default:** rejected. It is a second server, and no transaction covers both databases.
- **The official Qdrant crate:** rejected for now. Version 1.21.0 always brings `ring`, which
  [ADR-047](0021-post-quantum-key-exchange.md) rejects. The template calls the HTTP interface.
- **LanceDB, Amazon S3 Vectors, and Milvus:** recorded as candidates, and not tested.

## Consequences

- Vectorize is supported, but not tested here, because it has no local version.
- SQLite has no default for vector search yet.
- CI needs the pgvector image and a Qdrant server.

## Versioning

**MINOR (`4.5.0`).** It adds options for new work. No existing project has to change.
