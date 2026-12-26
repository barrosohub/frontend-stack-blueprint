---
title: "ADR-053: Five Vector Databases, and an Exact Search in SQLite"
version: "4.6.0"
updated: "2026-12-26"
tier: 3
---

# ADR-053: Five Vector Databases, and an Exact Search in SQLite

- **Status:** Accepted (`2026-12-26`)
- **Changes:** [ADR-049](0023-vector-search.md), which had no answer for SQLite, and named LanceDB and Milvus as
  candidates. The rest of it stays valid.
- **Related:** [Vector Search](../../stack/vector-search.md), [ADR-048](0022-choose-a-database.md),
  [ADR-047](0021-post-quantum-key-exchange.md)

## Context

SQLite is our first choice for one server, and a project on it had no way to search by meaning. The owner also asked
for five vector databases in total: "São cinco bancos vetoriais ao todo" (`2026-12-26`). The same document names the five
and their places. The exact search in SQLite is our addition, and is not one of them.

## Decision

1. **SQLite: an exact search in the same file.** It reads the vectors of one customer and compares them in Rust. It
   adds no crate and no server. The [template](../../templates/rust-sqlite-vector-search.md) is tested in CI.
2. **The five databases:** pgvector is the default, Vectorize is for code that runs only in Workers, and Qdrant is the
   next step. These three keep their places.
3. **LanceDB is decided, and in test,** for vectors in files or in object storage.
4. **Milvus is decided, and in test,** for collections that do not fit on one server, with a team to operate it.
5. **"In test" means: do not use it in a project yet.** It becomes supported with a template and a test in CI.
6. **No exception in `deny.toml`** for the official crates of LanceDB and Milvus. Both bring `ring` and `chrono`.

## Evidence

- **We ran the same search in five stores on one machine.** The
  [table](../../stack/vector-search.md#what-we-measured) has 100,000 vectors, a customer with 50,000 texts, and one with
  2,000. We did not run Vectorize, which needs an account.
- **SQLite was exact, and took 8 ms** for the customer with 2,000 texts. With 50,000 it took 168 ms, so a large customer
  is the limit. This test ran in Python, with 384 numbers for each vector. The
  [Rust template](../../stack/vector-search.md#what-we-measured) has 1,536, and has its own numbers.
- **LanceDB depends on the index.** `IVF_FLAT` found every right answer in 4 to 13 ms. `IVF_PQ`, which is smaller, found
  18% to 81% for the small customer with its default settings.
- **Milvus found all of them for the small customer.** For the large one it found 3% of the random vectors and 92% of the
  clustered ones with its default search, and 48% and 100% with a wider one. It used about 1 GB of memory, where pgvector
  used less than 200 MB. Its documentation asks for 8 GB.
- **`cargo deny` with the policy of our template rejects both crates.** Both bring `ring` and `chrono`, and licenses that
  the policy does not list: BSD-2-Clause and the Boost license, and for LanceDB also CC0-1.0 and MPL-2.0. A project
  could allow the licenses with a recorded reason. The two banned crates are the real obstacle.

**Not verified:** Vectorize, LanceDB on R2 or any object storage, Milvus on more than one server, real texts, and a
collection above 100,000 vectors. The reason to choose Milvus is one of these, so it stays in test.

## Alternatives

- **LanceDB as the answer for SQLite:** rejected for now. It adds 325 crates to the lockfile of the template,
  and the exact search is fast enough for a customer with thousands of texts.
- **[Vec1](https://sqlite.org/vec1), the vector extension of the SQLite project:** on the watch list. It is at 0.8, and
  no crate builds it for sqlx.
- **[sqlite-vec](https://github.com/asg017/sqlite-vec):** rejected. Its last stable version is 0.1.9, and the last
  release of any kind is from May 2026.
- **Amazon S3 Vectors:** stays a candidate, because it adds a second cloud.

## How to change our mind

- **SQLite:** a customer whose search misses the target time. Then move to Postgres, or measure Vec1 again.
- **LanceDB:** a project with vectors in object storage, and a crate that passes our `deny.toml` or a separate process.
- **Milvus:** a measured collection that one server with pgvector or Qdrant cannot hold.
- **Review both on `2027-06-30`.** If no project needed one of them by then, ask the owner whether it stays on the list.

## Consequences

- An agent proposes the search in SQLite for a new project on one server, and does not add Postgres only for this.
- The search in SQLite uses the processor of the API while it runs. Two searches run at the same time and the others wait,
  so a large customer makes the searches of everybody slower. Without that limit, 40 searches at once made another query
  wait 1.1 seconds.
- LanceDB and Milvus have no template, so an agent must not propose them.

## Versioning

**MINOR.** It adds an option for new work. No existing project has to change.
