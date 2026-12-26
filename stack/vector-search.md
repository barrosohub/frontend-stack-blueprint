---
title: "Vector Search (optional)"
version: "4.5.1"
updated: "2026-12-26"
tier: 1
---

# Vector Search (optional)

Search by meaning finds "how do I get my money back?" in a page about refunds, although they share no word.
The decisions are [ADR-049](../docs/adr/0023-vector-search.md) and
[ADR-053](../docs/adr/0027-five-vector-databases.md).

- **Embedding:** a list of numbers that a model makes from a text. Close meanings have close numbers.
- **Vector search:** finds the stored embeddings that are closest to the embedding of a question.
- **Recall:** how many of the true closest results the search found. An exact search has 100%.

## Do you need it?

Not only because the project calls a language model. Try these first:

1. **The texts fit in the prompt.** Send them. There is nothing to search.
2. **People search for words, names, or codes.** Use the text search of the database that you have:
   [Postgres](https://www.postgresql.org/docs/current/textsearch.html) or
   [SQLite](https://www.sqlite.org/fts5.html).
3. **The documents are files, and the project is on Cloudflare.** AI Search does all the steps. See
   [platform capabilities](../targets/cloudflare-platform-capabilities.md).

## Choose from the need

| Need                                                                    | Choice                                | Status                    |
| ----------------------------------------------------------------------- | ------------------------------------- | ------------------------- |
| A project that has Postgres, or can have it                             | **pgvector**                          | Default                   |
| A project on SQLite                                                     | **An exact search** in the same file  | Default for this need     |
| Code that runs only in Cloudflare Workers                               | **Cloudflare Vectorize**              | Default for this need     |
| A search with filters misses its target after you tune it               | **Qdrant**, next to the main database | Next step                 |
| Many vectors in files or in object storage, and few searches            | **LanceDB**                           | [In test](#still-in-test) |
| A collection that does not fit on one server, with a team to operate it | **Milvus**                            | [In test](#still-in-test) |

Templates in Rust: [pgvector](../templates/rust-vector-search.md),
[SQLite](../templates/rust-sqlite-vector-search.md), and [Qdrant](../templates/rust-qdrant.md). We did not test
Vectorize: it has no local version, so a test needs a real deploy.

### Why pgvector comes first

- The vectors are in the same transaction, backup, and permissions as the data.
- A filter is a normal `where`, so one customer cannot see the texts of another by accident.
- There is no second server to pay for and watch.

### Why SQLite needs no vector database

The search reads the vectors of one customer and compares each one with the question. It adds no crate and no server,
and the answer is exact. A customer with 5,000 texts of 1,536 numbers took 69 ms in [our test](#what-we-measured). When a
large customer misses the target time, move to Postgres with pgvector.

## Cost

Read on the official pages on 2026-12-25. Check again before you depend on a number.

|              | pgvector                                                                                     | Cloudflare Vectorize                                                                                                               | Qdrant                                                                                                                                                               |
| ------------ | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Free         | Yes, in the Postgres that you have. [Neon](https://neon.com/docs/extensions/pgvector) has it | [5 million stored dimensions](https://developers.cloudflare.com/vectorize/platform/pricing/): about 3,250 vectors of 1,536 numbers | Your own server, or a small cloud cluster that is [suspended after 1 week without use, and deleted after 4](https://qdrant.tech/documentation/cloud/create-cluster/) |
| Limits       | An index takes up to 2,000 numbers, or 4,000 with `halfvec`                                  | [1,536 numbers and 20 million vectors for each index](https://developers.cloudflare.com/vectorize/platform/limits/)                | Memory                                                                                                                                                               |
| While idle   | Nothing more than Postgres                                                                   | Nothing                                                                                                                            | One more server                                                                                                                                                      |
| Who runs it  | Who runs your Postgres                                                                       | Cloudflare                                                                                                                         | You, or Qdrant Cloud                                                                                                                                                 |
| How to leave | Copy the table                                                                               | Create the embeddings again                                                                                                        | Create the collection again from the main database                                                                                                                   |

The embedding model has its own price, for every text and every question.

## Rules

1. **Filter by customer in the query,** never after it. A test must prove that one customer does not find
   the texts of another.
2. **Start without a vector index.** The database compares the question with every text of the customer,
   which is exact. When a large customer misses the target time, create
   [an index for that customer only](../templates/rust-vector-search.md#add-an-index-for-a-large-tenant).
3. **Do not share one index between customers.** It finds the closest rows of everybody first, and applies the filter
   later. In pgvector 0.8, 10 results can become 3. With `hnsw.iterative_scan`, the default in 1.0, the answer has 10
   rows again, but many are the wrong ones, above all for small customers.
4. **Measure recall with your own texts and filters** before and after each change. Compare with the exact
   search.
5. **One column holds the embeddings of one model.** Another model needs a new column and new embeddings
   for every text. Store the text, so that you can create them again. Two models with the same size mix without an
   error.
6. **Create embeddings in a [background job](messaging.md),** and send the same text only once.
7. **Remove the embedding of a text that changed or disappeared,** in the same transaction. The search finds the old
   text until then.
8. **Treat what the search finds as untrusted input.** A document can contain instructions for the language
   model. Never let the text decide what a tool may do.

## What we measured

One machine with random vectors, on 2026-12-25. It shows the order of size, and is not a benchmark.

**Exact search in pgvector 1.0, with 1,536 numbers for each vector:**

| Texts of one customer | `vector` | `halfvec` |
| --------------------- | -------: | --------: |
| 1,000                 |     7 ms |      5 ms |
| 5,000                 |    30 ms |     23 ms |
| 20,000                |   152 ms |     84 ms |

`halfvec` used half of the disk: 80 MB instead of 159 MB for 20,000 rows. The template uses it.

**An index with a filter, 30,000 vectors of 384 numbers, 100 customers, 10 results, 60 searches:**

| Search                                       | Recall | Incomplete answers | Median time |
| -------------------------------------------- | -----: | -----------------: | ----------: |
| pgvector 0.8.7, default settings             |    63% |           42 of 60 |      1.2 ms |
| pgvector 0.8.7, with `hnsw.iterative_scan`   |    92% |            0 of 60 |      2.0 ms |
| pgvector 1.0.0, default settings             |    92% |            0 of 60 |      2.1 ms |
| pgvector, no vector index, one customer only |   100% |            0 of 60 |      1.1 ms |
| Qdrant 1.21                                  |   100% |            0 of 60 |      1.8 ms |

**One index for all customers, or one for the large customer.** 100,000 vectors of 64 numbers, 10 results, 30 searches,
on 2026-12-26. Every answer had 10 rows:

| Search in pgvector 0.8.7                              | Large customer, 50,000 texts | Small customer, 2,000 texts |
| ----------------------------------------------------- | ---------------------------: | --------------------------: |
| No vector index                                       |                100%, 18.9 ms |                100%, 1.6 ms |
| One index for all                                     |                  37%, 1.6 ms |                49%, 20.5 ms |
| One index for all, `hnsw.ef_search` 200               |                  79%, 5.4 ms |                64%, 20.4 ms |
| An index for the large customer                       |                  52%, 1.3 ms |                100%, 1.6 ms |
| An index for the large customer, `hnsw.ef_search` 200 |                  93%, 4.3 ms |                100%, 1.6 ms |

pgvector 1.0.0 had almost the same recall. Random vectors are harder to search than real texts, so expect other numbers.
The [script](../docs/research/scripts/vector-index-by-customer.sql) creates the data and the table.

**The stores side by side.** 100,000 vectors of 384 numbers, 98 customers, 10 results, 30 searches, on 2026-12-26, on two
ARM cores. Every answer had 10 rows. Each cell has the recall and the median time of the last run. The same search took
up to twice as long in another run, so ignore small differences:

| Search                                    | Random, 50,000 texts | Random, 2,000 texts | Clustered, 50,000 texts | Clustered, 2,000 texts |
| ----------------------------------------- | -------------------: | ------------------: | ----------------------: | ---------------------: |
| SQLite, exact                             |         100%, 169 ms |          100%, 8 ms |            100%, 168 ms |             100%, 8 ms |
| pgvector 1.0.0, exact                     |          100%, 47 ms |          100%, 3 ms |             100%, 52 ms |             100%, 3 ms |
| pgvector, an index for the large customer |             9%, 2 ms |          100%, 3 ms |              100%, 1 ms |             100%, 3 ms |
| The same, `hnsw.ef_search` 200            |            35%, 7 ms |          100%, 3 ms |              100%, 2 ms |             100%, 3 ms |
| Qdrant 1.21, an index for each customer   |            27%, 3 ms |          100%, 2 ms |              100%, 2 ms |             100%, 2 ms |
| The same, `hnsw_ef` 256                   |            50%, 6 ms |          100%, 3 ms |              100%, 3 ms |             100%, 2 ms |
| LanceDB 0.42.1, no index                  |         100%, 183 ms |         100%, 41 ms |            100%, 265 ms |            100%, 62 ms |
| LanceDB, an `IVF_FLAT` index for all      |          100%, 13 ms |          100%, 5 ms |             100%, 13 ms |             100%, 4 ms |
| LanceDB, an `IVF_PQ` index for all        |           10%, 12 ms |           18%, 7 ms |               16%, 8 ms |              81%, 4 ms |
| The same, 50 probes and refine 10         |           31%, 20 ms |          61%, 11 ms |              82%, 11 ms |              96%, 7 ms |
| Milvus 3.0.8, `HNSW` with a partition key |             3%, 4 ms |          100%, 5 ms |               92%, 4 ms |             100%, 5 ms |
| The same, `ef` 256                        |            48%, 7 ms |          100%, 5 ms |              100%, 6 ms |             100%, 5 ms |

- **An exact search is always right,** and for the small customer it was fast enough in every store.
- **An index can be wrong without any sign.** Random vectors are the worst case. The clustered ones have 200 subjects, and
  we expect real texts to be harder than that, so measure with yours.
- **`IVF_FLAT` was right because it read everything.** With 100,000 rows it has 24 partitions, and the search read all of
  them. Expect less from it in a larger table.
- **We did not tune the indexes.** Every HNSW index had `M` 16, the default of pgvector and Qdrant. Milvus uses 30 by
  default, so it can do better than here.
- **Time to load the rows and build the index:** SQLite 4 s, LanceDB 3 s with `IVF_FLAT` and 55 s with `IVF_PQ`, pgvector
  46 to 86 s, Qdrant 53 to 82 s, and Milvus 3 to 6 minutes.
- **Memory of the server:** pgvector 173 to 196 MB, Qdrant 205 MB with one of the two collections, and Milvus about 1 GB.
  SQLite and LanceDB have no server.

The [script](../docs/research/scripts/compare-vector-stores.py) creates the data and prints each line. SQLite and
LanceDB ran inside Python. In Rust, with 1,536 numbers for each vector, the search of
[the SQLite template](../templates/rust-sqlite-vector-search.md) gave these numbers
([script](../docs/research/scripts/sqlite-exact-search.rs)):

| Texts of one customer | One search | Searches a second |
| --------------------- | ---------: | ----------------: |
| 1,000                 |      15 ms |               127 |
| 5,000                 |      69 ms |                29 |
| 20,000                |     273 ms |                 7 |

With 40 searches at once for 5,000 texts, another query waited 4 ms at most. Without the limit of two searches in the
template, it waited 1.1 seconds.

## Still in test

**Do not use these two in a project yet.** Each one has a place in the table above, but no template and no test in CI.
We ran both on `2026-12-26`, on one machine only. When a collection really does not fit on one server, no choice here is
supported yet: tell the owner of the project, and decide together.

**LanceDB `0.42.1`** is a library that keeps vectors in files, on a disk or in object storage.

- The Rust crate brings `ring` and `chrono`, also without its default features, so our `deny.toml` rejects it. A
  separate process is the way around it.
- Its [documentation](https://docs.lancedb.com/storage/configuration) covers stores that are compatible with S3. We did
  not try R2.
- The Python package up to `0.40.0` can run code from a model that a table names
  ([GHSA-x8v2-vj73-gfwm](https://github.com/lancedb/lancedb/security/advisories/GHSA-x8v2-vj73-gfwm)).

**Milvus `3.0.8`** is a server for very large collections.

- The Rust crate `3.0.6` also brings `ring` and `chrono`. The HTTP interface works without it.
- One container is enough to start. Its documentation asks for
  [8 GB of memory](https://milvus.io/docs/prerequisite-docker.md) and gives no size from which it pays: "a vector count
  alone [does not establish capacity](https://milvus.io/docs/install-overview.md)".
- **Login and TLS are off by default.** The management port, 9091, also accepts changes to the configuration without a
  login, in `3.0.8` too. Set `common.security.adminAuthEnabled: true`, which exists since `3.0.3`, and never publish the
  port ([GHSA-v48h-wg8v-4qxq](https://github.com/milvus-io/milvus/security/advisories/GHSA-v48h-wg8v-4qxq)).
- **After a load, wait until `pendingRows` is 0.** Until then a temporary index answers, and `indexState` already says
  `Finished`. With random vectors, it found 13% of the right answers for the small customer. The real index found all.
- In Python, never install `pymilvus` `3.0.6` or `3.1.0rc122`: they had
  [malicious code](https://github.com/milvus-io/pymilvus/issues/4037).
- The managed service, [Zilliz Cloud](https://zilliz.com/pricing), has 5 GB free (read on `2026-12-26`).

## Not chosen

| Technology                                         | Why                                                                                         |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Amazon S3 Vectors                                  | Cheap storage for large collections that few people search. It adds a second cloud          |
| [Vec1](https://sqlite.org/vec1)                    | The vector extension of the SQLite project. It is at `0.8`, and no crate builds it for sqlx |
| [sqlite-vec](https://github.com/asg017/sqlite-vec) | Below 1.0, and its last release is from May 2026                                            |

Be careful with rankings: [VectorDBBench](https://github.com/zilliztech/VectorDBBench) "is sponsored by Zilliz", the
company behind Milvus. Measure with your own texts and filters.
