---
title: "Choose a Database (optional)"
version: "4.5.1"
updated: "2026-12-26"
tier: 1
---

# Choose a Database (optional)

Add a database only when data must live longer than the process. Then choose by where the code runs. The
decision is [ADR-048](../docs/adr/0022-choose-a-database.md). A project that already has a database keeps it.

## Choose from the need

| Need                                                                      | Choice                                                          | Status                |
| ------------------------------------------------------------------------- | --------------------------------------------------------------- | --------------------- |
| An API on one server with a disk that stays                               | **SQLite**, in a file next to the API                           | Default for this need |
| Code in a Cloudflare Worker                                               | **Cloudflare D1**                                               | Default for this need |
| Several servers, containers without a disk, or an extension like pgvector | **Postgres**, or Neon if you do not want to run it              | Default for this need |
| Reports over large files or exports                                       | DuckDB, next to the main database                               | Option, analysis only |
| [Links between rows](#graphs), such as "who follows whom"                 | Tables in the database that you have                            | Default for this need |
| [Search by meaning](vector-search.md)                                     | The database that you have: pgvector, or exact search in SQLite | Default for this need |

Templates: [Rust with SQLite](../templates/rust-sqlite.md) and
[Rust with Postgres](../templates/rust-postgres.md). For TypeScript, see
[Data Access](data-access.md), and for Neon and D1, [Managed Services](managed-services.md).

### Why SQLite can come first

- It costs nothing, and there is no server to update, watch, or connect to.
- It is a normal database: transactions, foreign keys, and SQL that mostly works in Postgres too.
- Its authors say that a site with [fewer than 100,000 hits a day](https://www.sqlite.org/whentouse.html)
  should work fine, and they call that number conservative.

### When SQLite is the wrong place

- **The disk does not stay.** A Cloudflare Container loses its files when it stops. Use Postgres there.
- **There are two servers.** SQLite does not share a file over the network safely.
- **Many processes write all the time.** Only one connection writes at a time, and the others wait.

## Cost

Read on the official pages on 2026-12-25. Check again before you depend on a number.

|                  | SQLite                                   | Cloudflare D1                                                                                                | Neon Postgres                                                                              |
| ---------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| Free             | Always. You need a server with a disk    | [5 million rows read and 100,000 written a day](https://developers.cloudflare.com/d1/platform/pricing/)      | [100 CU-hours a month and 1 GB for each project](https://neon.com/docs/introduction/plans) |
| Limit            | The disk, and one writer                 | [500 MB for each database](https://developers.cloudflare.com/d1/platform/limits/) when free, 10 GB when paid | It pauses after 5 idle minutes when free                                                   |
| At the limit     | Writers wait                             | Queries fail until the next day                                                                              | The database stops until the next month                                                    |
| Next price       | A larger server                          | Workers Paid, $5 a month                                                                                     | Pay for use                                                                                |
| Who makes copies | You                                      | Cloudflare, with Time Travel                                                                                 | Neon, with a short history when free                                                       |
| How to leave     | Move to Postgres: dates and types change | Export the SQL                                                                                               | `pg_dump`                                                                                  |

See [Choose by Cost](../guides/cost.md) for the steps and a free server.

## Rules

1. **Start with one database.** A second one needs a measured reason, because no transaction covers both.
2. **Make a backup, keep it on another machine, and restore it from time to time.** A backup that nobody
   restored is only a hope. For SQLite, the template has [the commands](../templates/rust-sqlite.md#make-a-backup).
3. **Change the schema only with migrations** in the repository.
4. **Let the database protect the data:** foreign keys, `not null`, `check`, and unique keys.
5. **Move from SQLite to Postgres when one of the [reasons above](#when-sqlite-is-the-wrong-place) applies,**
   not before. The change is easier when the SQL is in one module for each feature, as in the templates.

## Graphs

A small graph is two columns: where a link starts, and where it ends. A recursive query follows the links.
The templates for [SQLite](../templates/rust-sqlite.md#a-small-graph) and
[Postgres](../templates/rust-postgres.md#a-small-graph) have a tested example that also stops on a cycle. The SQL is
almost the same: Postgres needs the type of the parameters.

Look at a graph database only when a measured query misses its target after you add the indexes, or when
the project needs graph algorithms. The candidates have
[open questions](../backlog/under-evaluation.md) about their licenses.

## Analysis with DuckDB

DuckDB reads large files and columns fast, and is free. It is not the database of an application:
[one process writes to the file at a time](https://duckdb.org/docs/current/connect/concurrency). Version 2.0
also has a server mode, which we did not test.

Use its command-line tool or Python on an export. We do not recommend the crate `duckdb` in a Rust API,
because it brings chrono, which the `deny.toml` of the template rejects.
