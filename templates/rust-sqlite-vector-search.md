---
title: "Template: Vector Search in Rust with SQLite"
version: "4.5.1"
updated: "2026-12-26"
tier: 2
---

# Vector Search in Rust with SQLite Template

Adds search by meaning to the [Rust with SQLite template](rust-sqlite.md), with no new crate and no server. Read
[Vector Search](../stack/vector-search.md) first: it says when a project needs this. CI runs the tests on this page.

1. In the project of that template, run:

   ```bash
   cargo add tokio@1.55.0 --features sync
   ```

2. Create the files below, and make the [change](#change) to `src/lib.rs`.
3. Set `DIMENSIONS` to the size that your embedding model returns, and the length in the migration to 4 times that
   number. All rows must come from one model. SQLite cannot see a mix of two models with the same size, so create every
   embedding again when you change the model.
4. Run `cargo sqlx migrate run --ignore-missing` and `cargo sqlx prepare`.
5. Create each embedding in a [background job](rust-sqlite-jobs.md), and save it with `passages::save`. The call to
   the model is slow and can fail, so it does not belong in the request that saves the text. A job can run twice, and
   `save` keeps one passage for each text of a tenant.
6. When a text changes or disappears, call `passages::remove` with the old text, in the transaction that changes it.
   The search finds a passage until you remove it.

The search reads every passage of one tenant and compares it with the question. The answer is exact, and the time grows
with the passages of that tenant only. SQLite keeps the vectors in the same file, transaction, and backup as the text.

**Load:** two searches run at the same time, and the others wait for their turn, so the rest of the API keeps its
connections. On two cores, that gave about 125 searches a second for a tenant with 1,000 texts, 27 with 5,000, and 7 with
20,000. When people ask more often than that, the wait grows.

## Code

### `migrations/0004_passages.sql`

```sql
create table passages (
    id integer primary key,
    tenant_id integer not null,
    content text not null check (content <> ''),
    -- 1,536 numbers of 4 bytes. All rows come from one embedding model.
    embedding blob not null check (length(embedding) = 6144),
    -- A job can run twice. The same text stays one passage. This key stores each text a second time.
    unique (tenant_id, content)
) strict;

create index passages_tenant on passages (tenant_id);
```

### `src/passages.rs`

```rust
//! Finds the passages whose meaning is closest to a question, by reading all of one tenant.

use anyhow::{Context, ensure};
use sqlx::{SqliteExecutor, SqlitePool};
use tokio::sync::Semaphore;

/// The size that the embedding model returns. The migration has the same size in bytes.
pub const DIMENSIONS: usize = 1536;

/// Rows in memory at the same time: about 1.5 MB.
const PAGE: i64 = 256;

/// A search keeps a connection and a core busy. The pool has 10 connections, and the API needs the others.
static SEARCHES: Semaphore = Semaphore::const_new(2);

#[derive(Debug, PartialEq)]
pub struct Match {
    pub id: i64,
    pub content: String,
    /// 1 for the same direction, and -1 for the opposite one.
    pub similarity: f32,
}

/// Adds a passage. When the tenant already has this text, replaces its embedding.
pub async fn save(
    pool: &SqlitePool,
    tenant_id: i64,
    content: &str,
    embedding: &[f32],
) -> anyhow::Result<i64> {
    let embedding: Vec<u8> = unit(embedding)?
        .into_iter()
        .flat_map(f32::to_le_bytes)
        .collect();
    sqlx::query_scalar!(
        "insert into passages (tenant_id, content, embedding) values ($1, $2, $3)
         on conflict (tenant_id, content) do update set embedding = excluded.embedding
         returning id",
        tenant_id,
        content,
        embedding,
    )
    .fetch_one(pool)
    .await
    .context("insert passage")
}

/// Removes the passage with this text. Returns false when the tenant does not have it.
pub async fn remove(
    executor: impl SqliteExecutor<'_>,
    tenant_id: i64,
    content: &str,
) -> anyhow::Result<bool> {
    let result = sqlx::query!(
        "delete from passages where tenant_id = $1 and content = $2",
        tenant_id,
        content,
    )
    .execute(executor)
    .await
    .context("delete passage")?;
    Ok(result.rows_affected() == 1)
}

/// The closest passages of one tenant, the closest first.
pub async fn nearest(
    pool: &SqlitePool,
    tenant_id: i64,
    question: &[f32],
    limit: usize,
) -> anyhow::Result<Vec<Match>> {
    let question = unit(question)?;
    let _turn = SEARCHES.acquire().await?;
    // One transaction, so that every page reads the same moment.
    let mut transaction = pool.begin().await?;
    let mut best: Vec<(f32, i64)> = Vec::new();
    let mut last = i64::MIN;
    loop {
        let rows = sqlx::query!(
            "select id, embedding from passages
             where tenant_id = $1 and id > $2 order by id limit $3",
            tenant_id,
            last,
            PAGE,
        )
        .fetch_all(&mut *transaction)
        .await
        .context("read passages")?;
        let Some(row) = rows.last() else { break };
        last = row.id;
        best.extend(
            rows.iter()
                .map(|row| (similarity(&question, &row.embedding), row.id)),
        );
        best.sort_by(|a, b| b.0.total_cmp(&a.0));
        best.truncate(limit);
    }
    let mut matches = Vec::with_capacity(best.len());
    for (similarity, id) in best {
        let content = sqlx::query_scalar!("select content from passages where id = $1", id)
            .fetch_one(&mut *transaction)
            .await
            .context("read the text of a passage")?;
        matches.push(Match {
            id,
            content,
            similarity,
        });
    }
    Ok(matches)
}

/// The same direction with length 1, so that a product is enough to compare two of them.
fn unit(embedding: &[f32]) -> anyhow::Result<Vec<f32>> {
    ensure!(
        embedding.len() == DIMENSIONS,
        "expected {DIMENSIONS} dimensions, and got {}",
        embedding.len()
    );
    let length = embedding.iter().map(|x| x * x).sum::<f32>().sqrt();
    ensure!(length.is_normal(), "the embedding has no direction");
    Ok(embedding.iter().map(|x| x / length).collect())
}

fn similarity(question: &[f32], embedding: &[u8]) -> f32 {
    let (numbers, _) = embedding.as_chunks::<4>();
    question
        .iter()
        .zip(numbers)
        .map(|(a, b)| a * f32::from_le_bytes(*b))
        .sum()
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
use std::cmp::Reverse;

use api::{
    db,
    passages::{DIMENSIONS, nearest, remove, save},
};
use sqlx::SqlitePool;
use tempfile::{TempDir, tempdir};
use tokio::task::JoinSet;

/// A vector that points mostly to one axis, so the similarities are known.
fn embedding(axis: usize, noise: f32) -> Vec<f32> {
    let mut vector = vec![0.0; DIMENSIONS];
    vector[axis] = 1.0;
    vector[axis + 1] = noise;
    vector
}

#[tokio::test]
async fn finds_the_closest_passages_of_one_tenant() {
    let pool = db::connect("sqlite::memory:").await.unwrap();
    // More than two pages. The closest passage has the least noise, and is not the first one.
    for n in 0..600_i16 {
        let noise = f32::from((n - 400).abs()) / 100.0;
        let id = save(&pool, 1, &format!("text {n}"), &embedding(0, noise))
            .await
            .unwrap();
        assert_eq!(id, i64::from(n) + 1);
    }
    save(&pool, 2, "of another tenant", &embedding(0, 0.0))
        .await
        .unwrap();

    // The length of the question does not matter.
    let question: Vec<f32> = embedding(0, 0.0).iter().map(|x| x * 7.0).collect();
    let found = nearest(&pool, 1, &question, 3).await.unwrap();
    assert_eq!(found[0].content, "text 400");
    assert!((found[0].similarity - 1.0).abs() < 1e-6);
    let mut others = [found[1].id, found[2].id];
    others.sort_by_key(|id| Reverse(*id));
    assert_eq!(others, [402, 400]);

    assert_eq!(nearest(&pool, 2, &question, 3).await.unwrap().len(), 1);
    assert_eq!(nearest(&pool, 3, &question, 3).await.unwrap(), []);
}

#[tokio::test]
async fn the_same_text_stays_one_passage_with_the_last_embedding() {
    let pool = db::connect("sqlite::memory:").await.unwrap();
    let first = save(&pool, 1, "text", &embedding(0, 0.0)).await.unwrap();
    let other = save(&pool, 2, "text", &embedding(0, 0.0)).await.unwrap();
    assert_eq!(
        save(&pool, 1, "text", &embedding(5, 0.0)).await.unwrap(),
        first
    );
    assert_ne!(first, other);

    let found = nearest(&pool, 1, &embedding(5, 0.0), 3).await.unwrap();
    assert_eq!(found.len(), 1);
    assert!((found[0].similarity - 1.0).abs() < 1e-6);
}

#[tokio::test]
async fn a_removed_text_is_not_found_again() {
    let pool = db::connect("sqlite::memory:").await.unwrap();
    let question = embedding(0, 0.0);
    save(&pool, 1, "the price is 10", &question).await.unwrap();
    save(&pool, 2, "the price is 10", &question).await.unwrap();

    let mut transaction = pool.begin().await.unwrap();
    assert!(
        remove(&mut *transaction, 1, "the price is 10")
            .await
            .unwrap()
    );
    transaction.commit().await.unwrap();

    assert!(!remove(&pool, 1, "the price is 10").await.unwrap());
    assert_eq!(nearest(&pool, 1, &question, 3).await.unwrap(), []);
    assert_eq!(nearest(&pool, 2, &question, 3).await.unwrap().len(), 1);
}

/// A database in a file, because the one in memory does not let others write during a read.
async fn with_passages(count: i16) -> (SqlitePool, TempDir) {
    let directory = tempdir().unwrap();
    let url = format!("sqlite://{}/app.db", directory.path().display());
    let pool = db::connect(&url).await.unwrap();
    for n in 0..count {
        let noise = f32::from(n) / 100.0;
        save(&pool, 1, &format!("old {n}"), &embedding(0, noise))
            .await
            .unwrap();
    }
    (pool, directory)
}

#[tokio::test(flavor = "multi_thread")]
async fn a_search_sees_one_moment_while_others_write() {
    let (pool, _directory) = with_passages(400).await;
    let writer = tokio::spawn({
        let pool = pool.clone();
        async move {
            // The closest passages change all the time, and the tenant always has 400.
            for n in 0..400_i16 {
                let mut transaction = pool.begin().await.unwrap();
                remove(&mut *transaction, 1, &format!("old {n}"))
                    .await
                    .unwrap();
                transaction.commit().await.unwrap();
                save(&pool, 1, &format!("new {n}"), &embedding(0, 9.0))
                    .await
                    .unwrap();
            }
        }
    });
    let mut searches = 0;
    while !writer.is_finished() {
        let found = nearest(&pool, 1, &embedding(0, 0.0), 50).await.unwrap();
        assert_eq!(found.len(), 50);
        searches += 1;
    }
    writer.await.unwrap();
    assert!(searches > 10, "only {searches} searches during the writes");
}

#[tokio::test(flavor = "multi_thread")]
async fn many_searches_leave_connections_for_the_rest_of_the_api() {
    let (pool, _directory) = with_passages(600).await;
    let mut searches = JoinSet::new();
    for _ in 0..30 {
        let pool = pool.clone();
        searches.spawn(async move { nearest(&pool, 1, &embedding(0, 0.0), 3).await });
    }
    while let Some(found) = searches.join_next().await {
        assert_eq!(found.unwrap().unwrap().len(), 3);
    }
    // The pool opens a connection when no other is free, up to 10. Without the limit, it opened all of them.
    assert!(pool.size() < 6, "{} connections", pool.size());
}

#[tokio::test]
async fn refuses_an_embedding_without_a_direction_or_of_another_model() {
    let pool = db::connect("sqlite::memory:").await.unwrap();
    for wrong in [
        vec![0.0; DIMENSIONS],
        vec![f32::NAN; DIMENSIONS],
        vec![1.0; 3],
    ] {
        assert!(save(&pool, 1, "text", &wrong).await.is_err());
        assert!(nearest(&pool, 1, &wrong, 3).await.is_err());
    }
}
```
