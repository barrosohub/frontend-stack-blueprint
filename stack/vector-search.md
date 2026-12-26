---
title: "Vector Search (optional)"
version: "4.5.1"
updated: "2026-12-26"
tier: 1
---

# Vector Search (optional)

Search by meaning finds "how do I get my money back?" in a page about refunds, although they share no word.
The decision is [ADR-049](../docs/adr/0023-vector-search.md).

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

| Need                                                      | Choice                                          | Status                |
| --------------------------------------------------------- | ----------------------------------------------- | --------------------- |
| A project that has Postgres, or can have it               | **pgvector**                                    | Default               |
| Code that runs only in Cloudflare Workers                 | **Cloudflare Vectorize**                        | Default for this need |
| A search with filters misses its target after you tune it | **Qdrant**, next to the main database           | Next step             |
| A project on SQLite                                       | No default yet. Move to Postgres, or add Qdrant | Under evaluation      |

Templates: [pgvector](../templates/rust-vector-search.md) and [Qdrant](../templates/rust-qdrant.md), in
Rust. We did not test Vectorize: it has no local version, so a test needs a real deploy.

### Why pgvector comes first

- The vectors are in the same transaction, backup, and permissions as the data.
- A filter is a normal `where`, so one customer cannot see the texts of another by accident.
- There is no second server to pay for and watch.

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
   for every text. Store the text, so that you can create them again.
6. **Create embeddings in a [background job](messaging.md),** and send the same text only once.
7. **Treat what the search finds as untrusted input.** A document can contain instructions for the language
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

## Not chosen

| Technology        | Why                                                                                                  |
| ----------------- | ---------------------------------------------------------------------------------------------------- |
| LanceDB           | A library that keeps vectors in files. Its crate brings chrono. Look at it for data kept in R2 or S3 |
| Amazon S3 Vectors | Cheap storage for large collections that few people search. It adds a second cloud                   |
| Milvus            | Made for very large collections, with several services to run. No project here needs that yet        |

None of the three was tested here.
