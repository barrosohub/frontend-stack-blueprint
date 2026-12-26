---
title: "Template: Rust with Postgres"
version: "4.4.1"
updated: "2026-12-26"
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

2. Create the files below, and make the [changes](#changes) to the files of the API.
3. Install the command-line tool. These features need no OpenSSL on your computer:

   ```bash
   cargo install --locked sqlx-cli@0.9.1 --no-default-features --features postgres,rustls,sqlx-toml
   ```

4. Set `DATABASE_URL` in the environment. Run `cargo sqlx migrate run` and then
   `cargo sqlx prepare`, and commit the `.sqlx` directory.
5. Run `just openapi`, because the API has two new routes.

sqlx checks every `query!` against a real schema at compile time. It reads the schema from
`DATABASE_URL`, or from `.sqlx` when there is no database, as in the image build. Run
`cargo sqlx prepare` again after you change a query or a migration. This also applies to
`just openapi`, and to `pnpm contract` when the repository has a React app.

The connection uses `aws-lc-rs` for TLS, which offers the
[post-quantum key exchange](../stack/security.md#post-quantum-key-exchange). The shorter
feature, `tls-rustls`, means `ring`, which does not.

In CI, start a Postgres service, set `DATABASE_URL`, run `cargo sqlx migrate run` before
clippy, and add `cargo sqlx prepare --check` so that a stale `.sqlx` fails.

On Cloudflare Containers, store the URL with `npx wrangler@4.173.1 secret put DATABASE_URL`
(Node.js 22.19 or later),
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

### `build.rs`

```rust
// `sqlx::migrate!` embeds the migrations, so a new one must start a new build.
fn main() {
    println!("cargo:rerun-if-changed=migrations");
}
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
+use sqlx::PgPool;
@@
-fn routes() -> OpenApiRouter {
-    OpenApiRouter::with_openapi(Document::openapi()).nest("/api", clock::router())
+fn routes() -> OpenApiRouter<PgPool> {
+    let api = notes::router().merge(clock::router().with_state(()));
+    OpenApiRouter::with_openapi(Document::openapi()).nest("/api", api)
 }
@@
-pub fn app() -> Router {
-    let (router, _) = routes().split_for_parts();
+pub fn app(pool: PgPool) -> Router {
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

### Change `tests/http.rs`

These tests do not use the database, so their pool never connects.

```diff
 use serde_json::Value;
+use sqlx::postgres::PgPoolOptions;
 use tower::ServiceExt;
@@
-    let response = api::app().oneshot(request).await.unwrap();
+    let pool = PgPoolOptions::new()
+        .connect_lazy("postgres://localhost")
+        .unwrap();
+    let response = api::app(pool).oneshot(request).await.unwrap();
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
async fn reads_back_a_created_note(pool: PgPool) {
    let app = api::app(pool);
    let (status, created) = send(&app, create("hello")).await;
    assert_eq!(status, StatusCode::CREATED);

    let path = format!("/api/notes/{}", created["id"]);
    let request = Request::get(path).body(Body::empty()).unwrap();
    assert_eq!(send(&app, request).await, (StatusCode::OK, created));
}

#[sqlx::test]
async fn rejects_an_empty_note(pool: PgPool) {
    let (status, body) = send(&api::app(pool), create("  ")).await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(body["code"], "invalid");
}

#[sqlx::test]
async fn unknown_note_is_not_found(pool: PgPool) {
    let request = Request::get("/api/notes/1").body(Body::empty()).unwrap();
    let (status, body) = send(&api::app(pool), request).await;
    assert_eq!(status, StatusCode::NOT_FOUND);
    assert_eq!(body["code"], "not_found");
}
```
