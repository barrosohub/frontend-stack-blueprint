---
title: "Template: Vector Search in Rust with Postgres"
version: "4.5.0"
updated: "2026-12-26"
tier: 2
---

# Vector Search in Rust with Postgres Template

Adds search by meaning to the [Rust with Postgres template](rust-postgres.md) with pgvector. Read
[Vector Search](../stack/vector-search.md) first: it says when a project needs this. CI runs the tests on
this page against pgvector 0.8.7, the version that Neon offers.

1. Add the crate:

   ```sh
   cargo add pgvector@0.4.2 --features halfvec,sqlx
   ```

2. Create the files below, and make the [change](#change) to `src/lib.rs`.
3. Set `DIMENSIONS` and the size of the column to the size that your embedding model returns.
4. For local tests and CI, use the image `pgvector/pgvector:0.8.7-pg18` in place of `postgres:18`.
5. Create each embedding in a [background job](rust-jobs.md), and save it with `passages::save`. The call to
   the model is slow and can fail, so it does not belong in the request that saves the text.

The template has no vector index on purpose. It compares the question with every passage of one tenant,
which is exact, and fast while a tenant has few thousand passages.

## Add an index later

Do this when the search of your largest tenant misses its target time. First run it by hand in production,
so that writes continue while the index is built:

```sql
create index concurrently passages_embedding on passages
using hnsw (embedding halfvec_cosine_ops);
```

Then add a migration with the same statement, but with `create index if not exists` in place of
`create index concurrently`. It creates the index in the other databases.

Do not put `concurrently` in a migration. When two instances start together, one waits for the lock of the
migrations, the index waits for that one, and Postgres stops the index with "deadlock detected". An invalid
index stays behind.

The query does not change. An index gives approximate answers, so compare them with the exact ones on your
own data: run the same query after `set local enable_indexscan = off`.

## Code

### `migrations/0004_passages.sql`

```sql
create extension if not exists vector;

create table passages (
    id bigint generated always as identity primary key,
    tenant_id bigint not null,
    content text not null check (content <> ''),
    -- Half precision: half the storage of `vector`. All rows come from one embedding model.
    embedding halfvec(1536) not null check (l2_norm(embedding) > 0)
);

create index passages_tenant on passages (tenant_id);
```

### `src/passages.rs`

```rust
//! Finds the passages whose meaning is closest to a question.

use anyhow::{Context, ensure};
use pgvector::HalfVector;
use sqlx::PgPool;

/// The size that the embedding model returns, and the size of the column.
pub const DIMENSIONS: usize = 1536;

#[derive(Debug, PartialEq)]
pub struct Match {
    pub id: i64,
    pub content: String,
    /// 0 for the same direction, and 2 for the opposite one.
    pub distance: f64,
}

pub async fn save(
    pool: &PgPool,
    tenant_id: i64,
    content: &str,
    embedding: &[f32],
) -> anyhow::Result<i64> {
    let embedding = to_half(embedding)?;
    sqlx::query_scalar!(
        "insert into passages (tenant_id, content, embedding) values ($1, $2, $3) returning id",
        tenant_id,
        content,
        embedding as _,
    )
    .fetch_one(pool)
    .await
    .context("insert passage")
}

/// The closest passages of one tenant, the closest first.
pub async fn nearest(
    pool: &PgPool,
    tenant_id: i64,
    question: &[f32],
    limit: i64,
) -> anyhow::Result<Vec<Match>> {
    let question = to_half(question)?;
    let mut transaction = pool.begin().await?;
    // Only matters after you add an HNSW index: without it, pgvector 0.8 applies the filter
    // after the search and returns fewer rows than the limit.
    sqlx::query("set local hnsw.iterative_scan = strict_order")
        .execute(&mut *transaction)
        .await
        .context("set iterative scan")?;
    let matches = sqlx::query_as!(
        Match,
        r#"select id, content, embedding <=> $2 as "distance!"
           from passages
           where tenant_id = $1
           order by embedding <=> $2
           limit $3"#,
        tenant_id,
        question as _,
        limit,
    )
    .fetch_all(&mut *transaction)
    .await
    .context("search passages")?;
    transaction.commit().await?;
    Ok(matches)
}

fn to_half(embedding: &[f32]) -> anyhow::Result<HalfVector> {
    ensure!(
        embedding.len() == DIMENSIONS,
        "expected {DIMENSIONS} dimensions, and got {}",
        embedding.len()
    );
    Ok(HalfVector::from_f32_slice(embedding))
}
```

## Change

Add the line with `+`. CI applies this block too.

### Change `src/lib.rs`

```diff
 pub mod notes;
+pub mod passages;
```

## Tests

### `tests/passages.rs`

```rust
use api::passages::{DIMENSIONS, nearest, save};
use sqlx::{
    PgPool,
    postgres::{PgConnectOptions, PgPoolOptions},
};

const TENANTS: i64 = 40;

/// A vector that points mostly to one axis, so the distances are known.
fn embedding(axis: usize, noise: f32) -> Vec<f32> {
    let mut vector = vec![0.0; DIMENSIONS];
    vector[axis] = 1.0;
    vector[axis + 1] = noise;
    vector
}

/// 40 tenants with 50 random passages each, so a filter keeps 2.5% of the rows.
async fn seed(pool: &PgPool) {
    sqlx::query(
        "insert into passages (tenant_id, content, embedding)
         select n % $1, 'passage ' || n,
                (select array_agg(random() - 0.5) from generate_series(1, $2) where n > 0)::halfvec
         from generate_series(1, $1 * 50) n",
    )
    .bind(TENANTS)
    .bind(DIMENSIONS as i64)
    .execute(pool)
    .await
    .unwrap();
}

#[sqlx::test]
async fn returns_the_closest_passages_of_the_tenant_first(pool: PgPool) {
    let far = save(&pool, 1, "far", &embedding(10, 0.0)).await.unwrap();
    let near = save(&pool, 1, "near", &embedding(0, 0.5)).await.unwrap();
    let same = save(&pool, 1, "same", &embedding(0, 0.0)).await.unwrap();
    save(&pool, 2, "another tenant", &embedding(0, 0.0))
        .await
        .unwrap();

    let found = nearest(&pool, 1, &embedding(0, 0.0), 10).await.unwrap();
    let ids: Vec<i64> = found.iter().map(|found| found.id).collect();
    assert_eq!(ids, [same, near, far]);
    assert!(found[0].distance.abs() < 0.001);
}

#[sqlx::test]
async fn rejects_vectors_that_cannot_be_compared(pool: PgPool) {
    assert!(save(&pool, 1, "short", &[1.0, 2.0]).await.is_err());
    assert!(
        save(&pool, 1, "zero", &vec![0.0; DIMENSIONS])
            .await
            .is_err()
    );
    assert!(nearest(&pool, 1, &[1.0], 10).await.is_err());
}

#[sqlx::test]
async fn a_vector_index_still_fills_the_answer(options: PgPoolOptions, connect: PgConnectOptions) {
    // Without these two plans, Postgres has to use the vector index.
    let connect = connect.options([("enable_seqscan", "off"), ("enable_bitmapscan", "off")]);
    let pool = options.connect_with(connect).await.unwrap();
    seed(&pool).await;
    sqlx::raw_sql(
        "drop index passages_tenant;
         create index passages_embedding on passages using hnsw (embedding halfvec_cosine_ops)",
    )
    .execute(&pool)
    .await
    .unwrap();

    for tenant in 0..TENANTS {
        let found = nearest(&pool, tenant, &embedding(0, 0.3), 10)
            .await
            .unwrap();
        assert_eq!(found.len(), 10, "tenant {tenant}");
        // The index rounds the vectors once more, so two close neighbours may change places.
        assert!(found.is_sorted_by(|a, b| a.distance <= b.distance + 1e-4));
    }
}
```
