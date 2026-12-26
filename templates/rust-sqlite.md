---
title: "Template: Rust with SQLite"
version: "4.5.1"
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
migration or a query, run `cargo sqlx migrate run --ignore-missing` and `cargo sqlx prepare` again. The option matters
with the [jobs template](rust-sqlite-jobs.md), which records its own migrations in the same table.

In CI, set `DATABASE_URL`, run `cargo sqlx database setup` before clippy, and add
`cargo sqlx prepare --check` so that a stale `.sqlx` fails.

## Run the image

Keep the file in a volume. Without one, the data disappears with the container:

```sh
docker run --publish 127.0.0.1:8080:8080 --volume my-app-data:/data --env DATABASE_URL=sqlite:///data/app.db api
```

On [your own server](../targets/own-server.md), `compose.yaml` does the same with the
[change below](#changes). The name of the volume comes from the `name` at its top.

## Make a backup

The image has the command. It writes a complete copy while the API runs, with the date in the name:

```sh
docker compose run --rm --no-deps api backup /data/backups
```

A copy on the same disk does not survive the loss of the disk, so move it to another place. R2 has
[10 GB free](https://developers.cloudflare.com/r2/pricing/#free-tier). Create a bucket and a token for it, and write a
file `r2.env` that only you can read:

```sh
RCLONE_CONFIG_R2_TYPE=s3
RCLONE_CONFIG_R2_PROVIDER=Cloudflare
RCLONE_CONFIG_R2_ENDPOINT=https://<account>.r2.cloudflarestorage.com
RCLONE_CONFIG_R2_ACCESS_KEY_ID=<key>
RCLONE_CONFIG_R2_SECRET_ACCESS_KEY=<secret>
RCLONE_CONFIG_R2_NO_CHECK_BUCKET=true
```

[rclone](https://rclone.org/s3/#cloudflare-r2) sends the copies, and then deletes them from the volume:

```sh
docker run --rm --user 65532:65532 --volume my-app-data:/data --env-file r2.env rclone/rclone:1.76.1 \
  move /data/backups r2:my-backups/api --include '*.db'
```

Run both commands every day, for example with cron, and get an alert when one fails. In R2, add a
[lifecycle rule](https://developers.cloudflare.com/r2/buckets/object-lifecycles/) that deletes old copies. We tested
these commands with a local S3 server, and not with R2.

**To restore,** bring a copy back to the volume, change `DATABASE_URL` to its name, and start the API again. On a
new server, start the API once before you copy, because that creates the volume with the right owner:

```sh
docker run --rm --user 65532:65532 --volume my-app-data:/data --env-file r2.env rclone/rclone:1.76.1 \
  copy r2:my-backups/api/20261226T101112Z.db /data
```

Do not write over the old file: SQLite keeps changes in files next to it, and they do not fit the copy. Restore a
copy from time to time, to know that it works.

## Rules for SQLite

- **Keep the file on a local disk.** The locks of SQLite are not safe on a network file system.
- **Run one server.** Several processes can share the file, but only on the same machine.
- **Start a transaction that writes with `begin immediate`.** Only one connection writes at a time. With a
  normal `begin`, a transaction that reads and then writes can fail at once with "database is locked".
- **Do not copy the file while the API runs.** The last changes are in a second file. Use the
  [backup command](#make-a-backup).
- **Expect a busy file under load.** A write waits up to 5 seconds for the others. Then the API answers 503 with the
  code `busy`. That transaction saved nothing, so the client can send the request again.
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

use std::{
    fs::{self, File},
    io,
    path::{Path, PathBuf},
    str::FromStr,
};

use anyhow::Context;
use jiff::Timestamp;
use sqlx::{
    Connection, SqliteConnection, SqlitePool,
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
    let _lock = lock(options.get_filename()).await?;
    let pool = SqlitePool::connect_with(options)
        .await
        .context("open SQLite")?;
    let mut migrations = sqlx::migrate!();
    // After a rollback, the database has a migration that this version does not know.
    migrations.set_ignore_missing(true);
    migrations.run(&pool).await.context("apply migrations")?;
    Ok(pool)
}

/// Waits until no other process changes the tables, and holds the others until you drop the file.
/// sqlx does this in Postgres, but not in SQLite: two processes that start together would collide.
pub async fn lock(database: &Path) -> anyhow::Result<Option<File>> {
    // A database in memory has no file, and belongs to one process.
    if database.to_string_lossy().starts_with("file:") {
        return Ok(None);
    }
    let path = database.with_added_extension("lock");
    let wait = move || {
        let file = File::create(path)?;
        file.lock()?;
        Ok::<_, io::Error>(Some(file))
    };
    tokio::task::spawn_blocking(wait)
        .await?
        .context("lock the database for the migrations")
}

/// Writes a complete copy to `directory`, while the application keeps running.
pub async fn backup(url: &str, directory: &Path) -> anyhow::Result<PathBuf> {
    let options = SqliteConnectOptions::from_str(url).context("read DATABASE_URL")?;
    let mut connection = SqliteConnection::connect_with(&options)
        .await
        .context("open SQLite")?;
    fs::create_dir_all(directory).context("create the backup directory")?;
    let name = Timestamp::now().strftime("%Y%m%dT%H%M%SZ.db").to_string();
    let file = directory.join(name);
    // The name ends in `.db` only when the copy is complete.
    let part = file.with_extension("part");
    sqlx::query("vacuum into ?")
        .bind(part.to_str().context("backup path is not UTF-8")?)
        .execute(&mut connection)
        .await
        .context("write backup")?;
    fs::rename(&part, &file).context("finish backup")?;
    Ok(file)
}

/// Another writer kept the file for longer than the 5 seconds.
pub fn is_busy(error: &anyhow::Error) -> bool {
    const SQLITE_BUSY: i32 = 5;
    let code = error
        .downcast_ref::<sqlx::Error>()
        .and_then(|error| error.as_database_error()?.code()?.parse::<i32>().ok());
    // The first 8 bits are the kind of error, and the others give details.
    code.is_some_and(|code| code & 0xff == SQLITE_BUSY)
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
-use std::net::Ipv4Addr;
+use std::{env, net::Ipv4Addr, path::Path};

-use anyhow::Context;
-use api::config::Config;
+use anyhow::{Context, ensure};
+use api::{config::Config, db};
@@
     let config = Config::from_env()?;
+    let mut arguments = env::args().skip(1);
+    if let Some(command) = arguments.next() {
+        ensure!(command == "backup", "unknown command: {command}");
+        let directory = arguments.next().context("usage: api backup <directory>")?;
+        let file = db::backup(&config.database_url, Path::new(&directory)).await?;
+        tracing::info!(file = %file.display(), "backup written");
+        return Ok(());
+    }
@@
-    let router = api::app();
+    let pool = db::connect(&config.database_url).await?;
+    let router = api::app(pool);
```

### Change `src/error.rs`

```diff
 use utoipa::ToSchema;

+use crate::db;
+
@@
             Self::Invalid(_) => (StatusCode::UNPROCESSABLE_ENTITY, "invalid"),
+            Self::Internal(error) if db::is_busy(error) => {
+                tracing::warn!("another writer kept the database busy");
+                (StatusCode::SERVICE_UNAVAILABLE, "busy")
+            }
```

### Change `.gitignore`

```diff
 *.env
+*.db*
```

### Change `.dockerignore`

```diff
 *.env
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

### Change `compose.yaml`

SQLite writes temporary files, so keep the line `tmpfs: /tmp`. Without it, the migration of the
[job tables](rust-sqlite-jobs.md) fails with `disk I/O error`, and the API does not start.

```diff
+volumes:
+  data:
+    name: ${COMPOSE_PROJECT_NAME}-data
+
 services:
@@
       RUST_LOG: info
+      DATABASE_URL: sqlite:///data/app.db
+    volumes:
+      - data:/data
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
use std::{fs, path::Path, process::Command};

use api::db;
use sqlx::SqlitePool;
use tempfile::tempdir;

const COUNT: &str = "select count(*) from notes";

fn url(file: &Path) -> String {
    format!("sqlite://{}", file.display())
}

async fn open(file: &Path) -> SqlitePool {
    db::connect(&url(file)).await.unwrap()
}

#[tokio::test]
async fn two_processes_can_start_together() {
    // They collide in most of the rounds without the lock.
    for _ in 0..20 {
        let directory = tempdir().unwrap();
        let url = url(&directory.path().join("app.db"));
        let (first, second) = tokio::join!(db::connect(&url), db::connect(&url));
        first.unwrap();
        second.unwrap();
    }
}

#[tokio::test]
async fn the_previous_version_starts_after_a_newer_migration() {
    let directory = tempdir().unwrap();
    let file = directory.path().join("app.db");
    let pool = open(&file).await;
    sqlx::query(
        "insert into _sqlx_migrations (version, description, success, checksum, execution_time) \
         values (9999, 'from a newer version', true, x'', 0)",
    )
    .execute(&pool)
    .await
    .unwrap();
    open(&file).await;
}

#[tokio::test]
async fn restores_a_backup_made_while_the_application_writes() {
    let directory = tempdir().unwrap();
    let file = directory.path().join("app.db");
    let pool = open(&file).await;
    let insert = "insert into notes (text) values ('before')";
    sqlx::query(insert).execute(&pool).await.unwrap();

    let mut writing = pool.begin().await.unwrap();
    sqlx::query(insert).execute(&mut *writing).await.unwrap();
    let backups = directory.path().join("backups");
    let status = Command::new(env!("CARGO_BIN_EXE_api"))
        .arg("backup")
        .arg(&backups)
        .env("DATABASE_URL", url(&file))
        .status()
        .unwrap();
    assert!(status.success());
    writing.commit().await.unwrap();

    let copy = fs::read_dir(backups).unwrap().next().unwrap().unwrap();
    let restored = open(&copy.path()).await;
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
use std::time::Duration;

use axum::{
    Router,
    body::Body,
    http::{Request, StatusCode, header::CONTENT_TYPE},
};
use http_body_util::BodyExt;
use serde_json::{Value, json};
use sqlx::{
    SqlitePool,
    sqlite::{SqliteConnectOptions, SqlitePoolOptions},
};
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
async fn a_busy_database_asks_the_client_to_try_again(
    options: SqlitePoolOptions,
    connect: SqliteConnectOptions,
) {
    let connect = connect.busy_timeout(Duration::from_millis(10));
    let pool = options.connect_with(connect).await.unwrap();
    let _writing = pool.begin_with("begin immediate").await.unwrap();
    let (status, body) = send(&api::app(pool.clone()), create("hello")).await;
    assert_eq!(status, StatusCode::SERVICE_UNAVAILABLE);
    assert_eq!(body["code"], "busy");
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

Links between rows are two columns in a table, and a recursive query follows them. Postgres needs
[small changes](rust-postgres.md#a-small-graph). [Choose a Database](../stack/databases.md#graphs) says when this is not
enough.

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
