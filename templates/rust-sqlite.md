---
title: "Template: Rust with SQLite"
version: "4.5.0"
updated: "2026-12-26"
tier: 2
---

# Rust with SQLite Template

Adds a database to the [Rust API template](rust-api.md) with sqlx, in one file next to the API. It has no
server to pay for or operate. Read [Choose a Database](../stack/databases.md) first: SQLite needs a
server with a disk that stays, so it does not fit Cloudflare Containers. CI runs the tests on this page.

1. Add the crates:

   ```sh
   cargo add sqlx@0.9.1 --no-default-features --features macros,migrate,runtime-tokio,sqlite
   cargo add jiff-sqlx@1.0.0 --features sqlite
   cargo add --dev tempfile@3.27.0
   ```

2. Create the files below, and make the [changes](#changes) to the files of the API. Skip the
   [small graph](#a-small-graph) when the project does not need it.
3. Install the command-line tool:

   ```bash
   cargo install --locked sqlx-cli@0.9.1 --no-default-features --features sqlite,sqlx-toml
   ```

4. Set `DATABASE_URL=sqlite://dev.db` in the environment. Run `cargo sqlx database setup`, which creates the
   file and applies the migrations. Then run `cargo sqlx prepare`, and commit the `.sqlx` directory.
5. Run `just openapi`, because the API has two new routes.

sqlx checks every `query!` against a real schema at compile time. It reads the schema from
`DATABASE_URL`, or from `.sqlx` when there is no database, as in the image build. After you change a
migration or a query, run `cargo sqlx migrate run` and `cargo sqlx prepare` again.

In CI, set `DATABASE_URL`, run `cargo sqlx database setup` before clippy, and add
`cargo sqlx prepare --check` so that a stale `.sqlx` fails.

## Run the image

Keep the file in a volume. Without one, the data disappears with the container:

```sh
docker run --publish 127.0.0.1:8080:8080 --volume api-data:/data --env DATABASE_URL=sqlite:///data/app.db api
```

## Rules for SQLite

- **Keep the file on a local disk.** The locks of SQLite are not safe on a network file system.
- **Run one server.** Several processes can share the file, but only on the same machine.
- **Start a transaction that writes with `begin immediate`.** Only one connection writes at a time. With a
  normal `begin`, a transaction that reads and then writes can fail at once with "database is locked".
- **Make a backup, and copy it to another machine.** Do not copy the file while the API runs: the last
  changes are in a second file. `db::backup` writes a complete copy. Restore it from time to time, to
  know that it works.
- **Keep text as text.** SQLite has no date type. `strict` tables reject a value of the wrong type.

## Code

### `migrations/0001_notes.sql`

```sql
create table notes (
    id integer primary key,
    text text not null check (length(text) between 1 and 500),
    created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) strict;
```

### `build.rs`

```rust
// `sqlx::migrate!` embeds the migrations, so a new one must start a new build.
fn main() {
    println!("cargo:rerun-if-changed=migrations");
}
```

### `src/db.rs`

```rust
//! The SQLite file, opened once at startup.

use std::{path::Path, str::FromStr};

use anyhow::Context;
use sqlx::{
    SqlitePool,
    sqlite::{SqliteConnectOptions, SqliteJournalMode},
};

/// Opens a file such as `sqlite:///data/app.db`, and creates it when it is missing.
pub async fn connect(url: &str) -> anyhow::Result<SqlitePool> {
    // sqlx already checks foreign keys, and waits 5 seconds for another writer.
    let options = SqliteConnectOptions::from_str(url)
        .context("read DATABASE_URL")?
        .create_if_missing(true)
        // Reads continue while something writes.
        .journal_mode(SqliteJournalMode::Wal);
    let pool = SqlitePool::connect_with(options)
        .await
        .context("open SQLite")?;
    sqlx::migrate!()
        .run(&pool)
        .await
        .context("apply migrations")?;
    Ok(pool)
}

/// Writes a complete copy to a new file, while the application keeps running.
pub async fn backup(pool: &SqlitePool, file: &Path) -> anyhow::Result<()> {
    let file = file.to_str().context("backup path is not UTF-8")?;
    sqlx::query("vacuum into ?")
        .bind(file)
        .execute(pool)
        .await
        .context("write backup")?;
    Ok(())
}
```

### `src/notes.rs`

```rust
//! Example feature that stores data in SQLite.

use anyhow::Context;
use axum::{
    Json,
    extract::{Path, State},
    http::StatusCode,
};
use jiff::Timestamp;
use serde::{Deserialize, Serialize};
use sqlx::SqlitePool;
use utoipa::ToSchema;
use utoipa_axum::{router::OpenApiRouter, routes};

use crate::error::{ApiError, ErrorBody};

pub fn router() -> OpenApiRouter<SqlitePool> {
    OpenApiRouter::new()
        .routes(routes!(create_note))
        .routes(routes!(read_note))
}

#[derive(Deserialize, ToSchema)]
pub struct NewNote {
    pub text: String,
}

#[derive(Serialize, ToSchema)]
pub struct Note {
    pub id: i64,
    pub text: String,
    #[schema(value_type = String, format = DateTime)]
    pub created_at: Timestamp,
}

/// Create a note.
#[utoipa::path(
    post,
    path = "/notes",
    request_body = NewNote,
    responses((status = 201, body = Note), (status = 422, body = ErrorBody)),
)]
async fn create_note(
    State(pool): State<SqlitePool>,
    Json(input): Json<NewNote>,
) -> Result<(StatusCode, Json<Note>), ApiError> {
    let text = input.text.trim();
    if text.is_empty() || text.chars().count() > 500 {
        return Err(ApiError::Invalid("text must have 1 to 500 characters"));
    }
    // sqlx has no jiff support of its own, so the query names the jiff-sqlx type.
    let row = sqlx::query!(
        r#"insert into notes (text) values ($1)
           returning id, text, created_at as "created_at: jiff_sqlx::Timestamp""#,
        text,
    )
    .fetch_one(&pool)
    .await
    .context("insert note")?;
    let note = Note {
        id: row.id,
        text: row.text,
        created_at: row.created_at.to_jiff(),
    };
    Ok((StatusCode::CREATED, Json(note)))
}

/// Read a note.
#[utoipa::path(
    get,
    path = "/notes/{id}",
    params(("id" = i64, Path)),
    responses((status = 200, body = Note), (status = 404, body = ErrorBody)),
)]
async fn read_note(
    State(pool): State<SqlitePool>,
    Path(id): Path<i64>,
) -> Result<Json<Note>, ApiError> {
    let row = sqlx::query!(
        r#"select id, text, created_at as "created_at: jiff_sqlx::Timestamp"
           from notes where id = $1"#,
        id,
    )
    .fetch_optional(&pool)
    .await
    .context("select note")?
    .ok_or(ApiError::NotFound("note"))?;
    Ok(Json(Note {
        id: row.id,
        text: row.text,
        created_at: row.created_at.to_jiff(),
    }))
}
```

## Changes

Remove the lines with `-`, and add the lines with `+`. CI applies these blocks too.

### Change `src/lib.rs`

```diff
 pub mod config;
+pub mod db;
 pub mod error;
+pub mod notes;
@@
 use axum::{Router, http::StatusCode, routing::get};
+use sqlx::SqlitePool;
@@
-fn routes() -> OpenApiRouter {
-    OpenApiRouter::with_openapi(Document::openapi()).nest("/api", clock::router())
+fn routes() -> OpenApiRouter<SqlitePool> {
+    let api = notes::router().merge(clock::router().with_state(()));
+    OpenApiRouter::with_openapi(Document::openapi()).nest("/api", api)
 }
@@
-pub fn app() -> Router {
-    let (router, _) = routes().split_for_parts();
+pub fn app(pool: SqlitePool) -> Router {
+    let (router, _) = routes().with_state(pool).split_for_parts();
```

### Change `src/config.rs`

```diff
     pub port: u16,
+    pub database_url: String,
@@
             port: port.parse().context("PORT must be a port number")?,
+            database_url: env::var("DATABASE_URL").context("DATABASE_URL is missing")?,
```

### Change `src/main.rs`

```diff
-use api::config::Config;
+use api::{config::Config, db};
@@
-    let router = api::app();
+    let pool = db::connect(&config.database_url).await?;
+    let router = api::app(pool);
```

### Change `.gitignore`

```diff
 .env
+*.db*
```

### Change `.dockerignore`

```diff
 .env
+*.db*
```

### Change `Dockerfile`

The API does not run as root, so the directory of the file must belong to its user.

```diff
 COPY . .
+RUN mkdir /data
@@
 COPY --from=build /api /api
+COPY --from=build --chown=65532:65532 /data /data
```

### Change `tests/http.rs`

These tests do not use the database, so their pool never opens a file.

```diff
 use serde_json::Value;
+use sqlx::sqlite::SqlitePoolOptions;
 use tower::ServiceExt;
@@
-    let response = api::app().oneshot(request).await.unwrap();
+    let pool = SqlitePoolOptions::new()
+        .connect_lazy("sqlite::memory:")
+        .unwrap();
+    let response = api::app(pool).oneshot(request).await.unwrap();
```

## Tests

### `tests/db.rs`

```rust
use api::db;
use sqlx::SqlitePool;
use tempfile::tempdir;

const COUNT: &str = "select count(*) from notes";

async fn open(file: &std::path::Path) -> SqlitePool {
    db::connect(&format!("sqlite://{}", file.display()))
        .await
        .unwrap()
}

#[tokio::test]
async fn restores_a_backup_made_while_the_application_writes() {
    let directory = tempdir().unwrap();
    let pool = open(&directory.path().join("app.db")).await;
    let insert = "insert into notes (text) values ('before')";
    sqlx::query(insert).execute(&pool).await.unwrap();

    let mut writing = pool.begin().await.unwrap();
    sqlx::query(insert).execute(&mut *writing).await.unwrap();
    let copy = directory.path().join("backup.db");
    db::backup(&pool, &copy).await.unwrap();
    writing.commit().await.unwrap();

    let restored = open(&copy).await;
    let check: String = sqlx::query_scalar("pragma integrity_check")
        .fetch_one(&restored)
        .await
        .unwrap();
    let count: i64 = sqlx::query_scalar(COUNT)
        .fetch_one(&restored)
        .await
        .unwrap();
    // The copy has what was committed when it started, and nothing in the middle.
    assert_eq!((check.as_str(), count), ("ok", 1));
}

#[tokio::test]
async fn writers_wait_for_each_other() {
    let directory = tempdir().unwrap();
    let pool = open(&directory.path().join("app.db")).await;
    let mut writers = tokio::task::JoinSet::new();
    for _ in 0..200 {
        let pool = pool.clone();
        writers.spawn(async move {
            // Reads before it writes, so it must take the lock at the start.
            let mut transaction = pool.begin_with("begin immediate").await?;
            sqlx::query(COUNT).execute(&mut *transaction).await?;
            sqlx::query("insert into notes (text) values ('note')")
                .execute(&mut *transaction)
                .await?;
            transaction.commit().await
        });
    }
    while let Some(result) = writers.join_next().await {
        result.unwrap().unwrap();
    }
    let count: i64 = sqlx::query_scalar(COUNT).fetch_one(&pool).await.unwrap();
    assert_eq!(count, 200);
}
```

### `tests/notes.rs`

```rust
use axum::{
    Router,
    body::Body,
    http::{Request, StatusCode, header::CONTENT_TYPE},
};
use http_body_util::BodyExt;
use serde_json::{Value, json};
use sqlx::SqlitePool;
use tower::ServiceExt;

async fn send(app: &Router, request: Request<Body>) -> (StatusCode, Value) {
    let response = app.clone().oneshot(request).await.unwrap();
    let status = response.status();
    let body = response.into_body().collect().await.unwrap().to_bytes();
    (status, serde_json::from_slice(&body).unwrap())
}

fn create(text: &str) -> Request<Body> {
    Request::post("/api/notes")
        .header(CONTENT_TYPE, "application/json")
        .body(Body::from(json!({ "text": text }).to_string()))
        .unwrap()
}

// Each test gets its own database with the migrations applied.
#[sqlx::test]
async fn reads_back_a_created_note(pool: SqlitePool) {
    let app = api::app(pool);
    let (status, created) = send(&app, create("hello")).await;
    assert_eq!(status, StatusCode::CREATED);

    let path = format!("/api/notes/{}", created["id"]);
    let request = Request::get(path).body(Body::empty()).unwrap();
    assert_eq!(send(&app, request).await, (StatusCode::OK, created));
}

#[sqlx::test]
async fn rejects_an_empty_note(pool: SqlitePool) {
    let (status, body) = send(&api::app(pool), create("  ")).await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(body["code"], "invalid");
}

#[sqlx::test]
async fn unknown_note_is_not_found(pool: SqlitePool) {
    let request = Request::get("/api/notes/1").body(Body::empty()).unwrap();
    let (status, body) = send(&api::app(pool), request).await;
    assert_eq!(status, StatusCode::NOT_FOUND);
    assert_eq!(body["code"], "not_found");
}
```

## A small graph

Links between rows are two columns in a table, and a recursive query follows them. The same SQL works in
Postgres. [Choose a Database](../stack/databases.md#graphs) says when this is not enough.

### `migrations/0002_note_links.sql`

```sql
-- A small graph: each row is a link from one note to another.
create table note_links (
    source_id integer not null references notes (id) on delete cascade,
    target_id integer not null references notes (id) on delete cascade,
    primary key (source_id, target_id)
) strict, without rowid;

create index note_links_target on note_links (target_id);
```

### Change `src/lib.rs`

```diff
 pub mod error;
+pub mod links;
```

### `src/links.rs`

```rust
//! A small graph in the tables of the application: which notes lead to which.

use anyhow::Context;
use sqlx::SqlitePool;

/// Links one note to another. Repeating it changes nothing.
pub async fn link(pool: &SqlitePool, source_id: i64, target_id: i64) -> anyhow::Result<()> {
    sqlx::query!(
        "insert into note_links (source_id, target_id) values ($1, $2) on conflict do nothing",
        source_id,
        target_id,
    )
    .execute(pool)
    .await
    .context("insert link")?;
    Ok(())
}

/// The notes that `start` leads to in at most `steps` links, the closest first.
pub async fn reachable(pool: &SqlitePool, start: i64, steps: i64) -> anyhow::Result<Vec<i64>> {
    // `union` drops repeated rows, and the limit of steps ends a cycle.
    sqlx::query_scalar!(
        r#"with recursive reached (id, step) as (
               select $1, 0
               union
               select note_links.target_id, reached.step + 1
               from reached
               join note_links on note_links.source_id = reached.id
               where reached.step < $2
           )
           select id as "id!: i64" from reached
           where id <> $1
           group by id
           order by min(step), id"#,
        start,
        steps,
    )
    .fetch_all(pool)
    .await
    .context("walk links")
}
```

### `tests/links.rs`

```rust
use api::links::{link, reachable};
use sqlx::SqlitePool;

#[sqlx::test]
async fn follows_links_up_to_the_limit(pool: SqlitePool) {
    for id in 1..=4 {
        sqlx::query("insert into notes (id, text) values ($1, 'note')")
            .bind(id)
            .execute(&pool)
            .await
            .unwrap();
    }
    // 1 -> 2 -> 3 -> 4, and 3 goes back to 1.
    for (source, target) in [(1, 2), (2, 3), (3, 4), (3, 1), (3, 1)] {
        link(&pool, source, target).await.unwrap();
    }
    assert_eq!(reachable(&pool, 1, 1).await.unwrap(), [2]);
    assert_eq!(reachable(&pool, 1, 2).await.unwrap(), [2, 3]);
    assert_eq!(reachable(&pool, 1, 50).await.unwrap(), [2, 3, 4]);
    assert_eq!(reachable(&pool, 4, 50).await.unwrap(), Vec::<i64>::new());
}

#[sqlx::test]
async fn rejects_a_link_to_a_note_that_does_not_exist(pool: SqlitePool) {
    assert!(link(&pool, 1, 2).await.is_err());
}
```
