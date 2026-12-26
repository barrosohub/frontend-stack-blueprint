---
title: "Template: Rust with Postgres"
version: "4.5.0"
updated: "2026-12-25"
tier: 2
---

# Rust with Postgres Template

Adds a database to the [Rust API template](rust-api.md) with sqlx. CI runs the tests on
this page against a real Postgres.

1. Add the crates:

   ```sh
   cargo add sqlx@0.9.1 --no-default-features --features macros,migrate,postgres,runtime-tokio,tls-rustls-aws-lc-rs
   cargo add jiff-sqlx@1.0.0 --features postgres
   ```

2. Create the files below, and add `pub mod db;` and `pub mod notes;` to `src/lib.rs`.
3. Give the pool to the router: change `app()` to `app(pool: PgPool)`, and merge
   `notes::router().with_state(pool)` next to `clock::router()`. The existing tests
   become `#[sqlx::test]` functions that receive the pool.
4. Read `DATABASE_URL` in `Config::from_env`, and call `db::connect` in `main` before the
   server listens.
5. Install the command-line tool with `cargo install --locked sqlx-cli@0.9.1`. Run
   `cargo sqlx migrate run` and then `cargo sqlx prepare`, and commit the `.sqlx`
   directory.

sqlx checks every `query!` against a real schema at compile time. It reads the schema from
`DATABASE_URL`, or from `.sqlx` when there is no database, as in the image build. Run
`cargo sqlx prepare` again after you change a query or a migration.

The connection uses `aws-lc-rs` for TLS, which offers the
[post-quantum key exchange](../stack/security.md#post-quantum-key-exchange). The shorter
feature, `tls-rustls`, means `ring`, which does not.

In CI, start a Postgres service, set `DATABASE_URL`, run `cargo sqlx migrate run` before
clippy, and add `cargo sqlx prepare --check` so that a stale `.sqlx` fails.

On Cloudflare Containers, store the URL with `npx wrangler@4.173.1 secret put DATABASE_URL`,
pass it in the `env` of `container.start()`, and set `enableInternet` to `true`.

With Neon, use the direct connection string. The process keeps its own pool, and the
migration lock does not work through a transaction pooler.

## Code

### `migrations/0001_notes.sql`

```sql
create table notes (
    id bigint generated always as identity primary key,
    text text not null check (char_length(text) between 1 and 500),
    created_at timestamptz not null default now()
);
```

### `src/db.rs`

```rust
//! The Postgres pool, created once at startup.

use std::time::Duration;

use anyhow::Context;
use sqlx::{PgPool, postgres::PgPoolOptions};

pub async fn connect(url: &str) -> anyhow::Result<PgPool> {
    let pool = PgPoolOptions::new()
        // Every instance has its own pool; keep the sum below the database limit.
        .max_connections(5)
        .acquire_timeout(Duration::from_secs(3))
        .connect(url)
        .await
        .context("connect to Postgres")?;
    // sqlx takes a lock, so instances that start together do not collide.
    sqlx::migrate!()
        .run(&pool)
        .await
        .context("apply migrations")?;
    Ok(pool)
}
```

### `src/notes.rs`

```rust
//! Example feature that stores data in Postgres.

use anyhow::Context;
use axum::{
    Json,
    extract::{Path, State},
    http::StatusCode,
};
use jiff::Timestamp;
use serde::{Deserialize, Serialize};
use sqlx::PgPool;
use utoipa::ToSchema;
use utoipa_axum::{router::OpenApiRouter, routes};

use crate::error::{ApiError, ErrorBody};

pub fn router() -> OpenApiRouter<PgPool> {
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
    State(pool): State<PgPool>,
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
    State(pool): State<PgPool>,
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

## Tests

### `tests/notes.rs`

```rust
use axum::{
    Router,
    body::Body,
    http::{Request, StatusCode, header::CONTENT_TYPE},
};
use http_body_util::BodyExt;
use serde_json::{Value, json};
use sqlx::PgPool;
use tower::ServiceExt;

fn app(pool: PgPool) -> Router {
    api::notes::router().with_state(pool).split_for_parts().0
}

async fn send(app: &Router, request: Request<Body>) -> (StatusCode, Value) {
    let response = app.clone().oneshot(request).await.unwrap();
    let status = response.status();
    let body = response.into_body().collect().await.unwrap().to_bytes();
    (status, serde_json::from_slice(&body).unwrap())
}

fn create(text: &str) -> Request<Body> {
    Request::post("/notes")
        .header(CONTENT_TYPE, "application/json")
        .body(Body::from(json!({ "text": text }).to_string()))
        .unwrap()
}

// Each test gets its own database with the migrations applied.
#[sqlx::test]
async fn reads_back_a_created_note(pool: PgPool) {
    let app = app(pool);
    let (status, created) = send(&app, create("hello")).await;
    assert_eq!(status, StatusCode::CREATED);

    let path = format!("/notes/{}", created["id"]);
    let request = Request::get(path).body(Body::empty()).unwrap();
    assert_eq!(send(&app, request).await, (StatusCode::OK, created));
}

#[sqlx::test]
async fn rejects_an_empty_note(pool: PgPool) {
    let (status, body) = send(&app(pool), create("  ")).await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(body["code"], "invalid");
}

#[sqlx::test]
async fn unknown_note_is_not_found(pool: PgPool) {
    let request = Request::get("/notes/1").body(Body::empty()).unwrap();
    let (status, body) = send(&app(pool), request).await;
    assert_eq!(status, StatusCode::NOT_FOUND);
    assert_eq!(body["code"], "not_found");
}
```
