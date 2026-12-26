---
title: "ADR-048: Choose a Database"
version: "4.5.0"
updated: "2026-12-26"
tier: 3
---

# ADR-048: Choose a Database

- **Status:** Accepted (`2026-12-26`)
- **Related:** [Choose a Database](../../stack/databases.md), [ADR-043](0017-lowest-total-cost.md),
  [ADR-044](0018-choose-a-stack.md), [ADR-046](0020-queues-and-background-jobs.md)

## Context

The blueprint supported Neon, Cloudflare D1, and SQLite through sqlx, but did not say when to use each one.
[ADR-043](0017-lowest-total-cost.md) asks for the free option first, and the only complete Rust template
needed Postgres.

## Decision

1. **SQLite** for an API on one server with a disk that stays. It is the free first step.
2. **Cloudflare D1** for code in a Worker.
3. **Postgres** for several servers, for containers without a disk, and for extensions. Neon stays the
   managed option.
4. **DuckDB** only for analysis, next to the main database.
5. **A small graph lives in tables** of the same database, with recursive queries. A graph database needs a
   measured query that misses its target, or a need for graph algorithms.
6. **Jobs may live in SQLite too,** with apalis, on the same server.

A project that already has a database keeps it.

## Evidence

CI builds a project from the SQLite templates and tests a backup made during a write, 200 writers at the
same time, a graph with a cycle, and a worker that is killed in the middle of a job.

The trials on 2026-12-26 found traps that the templates avoid:

- **apalis-sqlite 1.4.0 does not wait between attempts.** It ignores `RetryAfterError`, and used all five
  attempts in about one second. The template writes the time of the next attempt itself.
- **`SqliteStorage::setup` turns `synchronous` off,** which can corrupt the file when the power fails. The
  template runs only the migrations.
- **apalis and the project record migrations in the same table,** so the second start fails without
  `set_ignore_missing`.
- **A transaction that reads and then writes** can fail at once when another one writes. The template
  starts it with `begin immediate`.

## Alternatives

- **Postgres for every project:** rejected. It is a server to run, or a free plan that pauses and has a
  monthly limit.
- **SQLite for every project:** rejected. Cloudflare Containers has no disk that stays.
- **A graph database, or one database for all models:** not now. SurrealDB and FalkorDB stay under
  evaluation, mainly because of their licenses.
- **Litestream for continuous backups:** a candidate. We did not test it.

## Consequences

- A project that grows from one server to two has to move from SQLite to Postgres. The page says when, and
  the templates keep the SQL in one module for each feature.
- The person who runs the server is responsible for the backups.

## Versioning

**MINOR (`4.5.0`).** It adds guidance and templates. No existing project has to change.
