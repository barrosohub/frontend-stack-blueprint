---
title: "Template: Background Jobs in Rust with SQLite"
version: "4.5.1"
updated: "2026-12-26"
tier: 2
---

# Background Jobs in Rust with SQLite Template

Adds background jobs to the [Rust with SQLite template](rust-sqlite.md) with apalis. The jobs live in
the same file as the data, so there is no server to add. Read
[Queues and Background Jobs](../stack/messaging.md) first. CI runs the tests on this page, and one of
them kills a worker in the middle of a job.

1. Add the crates:

   ```sh
   cargo add apalis@1.5.0 --no-default-features
   cargo add apalis-sqlite@1.4.0 --no-default-features --features json,migrate,tokio
   cargo add serde_json@1.0.157
   cargo add tokio@1.55.0 --features time
   ```

   Do not use the feature `tokio-comp`. It brings `ring`, which the `deny.toml` of the template rejects.

2. Create the files below, and make the [changes](#changes) to the files of the API.
3. Move `DATABASE_URL` from the environment to a `.env` file, also in CI. The reason is the
   [same as with Postgres](rust-jobs.md#database_url-belongs-in-env). Run `just clippy` before
   `cargo sqlx prepare`, which fails when apalis is not compiled yet.
4. Save the job in the transaction that saves the data, so that both commit or neither does:

   ```rust
   let mut transaction = pool.begin_with("begin immediate").await?;
   // Insert the order here, with `&mut *transaction`.
   receipts::enqueue(&mut transaction, order_id).await?;
   transaction.commit().await?;
   ```

5. Run `just run api` and, in another terminal, `just run worker`. In production, the worker is its own
   process too: start the same image on the same machine, with the same volume and
   `--entrypoint /worker`.

**Do not call `SqliteStorage::setup`.** It turns `synchronous` off, and then a power failure can corrupt
the file. `receipts::setup` runs only the migrations of apalis.

A job behaves [as it does with Postgres](rust-jobs.md#what-happens-to-a-job): the same attempts, limits,
and recovery after about 15 seconds. The tables are `Jobs` and `Workers`. Alert on these two numbers:

```sql
-- Jobs that need a person.
select count(*) from Jobs
where status = 'Killed' or (status = 'Failed' and attempts >= max_attempts);

-- Seconds that the oldest job has waited.
select unixepoch() - min(run_at) from Jobs
where status = 'Pending' and run_at <= unixepoch();
```

Finished jobs stay in the table until you delete them. Run this once a day:

```sql
delete from Jobs where status = 'Done' and done_at < unixepoch() - 7 * 86400;
```

## Give the worker time to stop

A job may take 30 seconds, but `docker stop` kills the container after 10. Give it more time, or each deploy
interrupts jobs: `docker run --stop-timeout 40`, or `stop_grace_period: 40s` in Docker Compose.

## Code

### `migrations/0003_receipts.sql`

```sql
create table orders (
    id integer primary key
) strict;

create table receipts (
    order_id integer primary key references orders (id),
    sent_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) strict;
```

### `src/receipts.rs`

```rust
//! Background job that sends the receipt of an order.

use std::time::Duration;

use anyhow::Context;
use apalis::prelude::*;
use apalis_sqlite::{Config, SqliteStorage, queries::push_tasks};
use jiff::Timestamp;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sqlx::{SqliteConnection, SqlitePool};
use tokio::time::timeout;

use crate::db;

const QUEUE: &str = "receipts";
const VERSION: u8 = 1;
const MAX_ATTEMPTS: usize = 5;
const MAX_DELAY_SECONDS: i64 = 300;
const JOB_TIMEOUT: Duration = Duration::from_secs(30);
const POLL_INTERVAL: Duration = Duration::from_secs(1);
// Another worker takes the jobs of a dead one after HEARTBEAT x MISSED_HEARTBEATS.
const HEARTBEAT: Duration = Duration::from_secs(5);
const MISSED_HEARTBEATS: usize = 3;

/// Only an identifier: the worker reads the current data from the database.
#[derive(Serialize, Deserialize)]
struct ReceiptJob {
    version: u8,
    order_id: i64,
}

/// Creates the tables of apalis. Call it at startup, after the migrations of the project.
pub async fn setup(pool: &SqlitePool) -> anyhow::Result<()> {
    let _lock = db::lock(pool.connect_options().get_filename()).await?;
    let mut migrations = SqliteStorage::<()>::migrations();
    // The project records its own migrations in the same table.
    migrations.set_ignore_missing(true);
    migrations.run(pool).await.context("create job tables")
}

/// Saves the job in the transaction of `connection`, so both commit or neither does.
pub async fn enqueue(connection: &mut SqliteConnection, order_id: i64) -> anyhow::Result<()> {
    let job = serde_json::to_vec(&ReceiptJob {
        version: VERSION,
        order_id,
    })?;
    let task = TaskBuilder::new(job).max_attempts(MAX_ATTEMPTS).build();
    push_tasks(connection, QUEUE, &[task])
        .await
        .context("save job")
}

/// Runs jobs until `stop` completes, and then finishes the ones that started.
pub async fn work<S>(pool: SqlitePool, stop: S) -> anyhow::Result<()>
where
    S: Future<Output = ()> + Send + 'static,
{
    let config = Config::default()
        .queue(QUEUE)
        .heartbeat_interval(HEARTBEAT)
        .missed_heartbeats(MISSED_HEARTBEATS);
    let backend = SqliteStorage::<Value>::new(&pool)
        .with_config(config)
        .poll_with_strategy(Strategy::new().interval(POLL_INTERVAL));
    // A new name for each start: apalis rejects the name of a worker that died just now.
    let name = format!("{QUEUE}-{}", Timestamp::now().as_nanosecond());
    WorkerBuilder::new(name)
        .backend(backend)
        .data(pool)
        .build(handle)
        .run_until(async move {
            stop.await;
            Ok::<_, WorkerError>(())
        })
        .await
        .context("run worker")
}

// Reads the job here: when apalis cannot decode one, it stops the whole worker.
async fn handle(
    job: Value,
    id: TaskId,
    attempt: Attempt,
    pool: Data<SqlitePool>,
) -> Result<(), BoxDynError> {
    // apalis counts the attempts of a worker that died, but does not stop at the limit.
    if attempt.current() > MAX_ATTEMPTS {
        return Err(AbortError::new("too many attempts").into());
    }
    // A job with another format can never succeed, so do not retry it.
    let job: ReceiptJob = serde_json::from_value(job).map_err(AbortError::new)?;
    if job.version != VERSION {
        return Err(AbortError::new("unknown job version").into());
    }
    let error = match timeout(JOB_TIMEOUT, send(&pool, job.order_id)).await {
        Ok(Ok(())) => return Ok(()),
        Ok(Err(error)) => error,
        Err(elapsed) => elapsed.into(),
    };
    let exponent = attempt.current().try_into().unwrap_or(u32::MAX);
    let seconds = 2_i64.saturating_pow(exponent).min(MAX_DELAY_SECONDS);
    tracing::warn!(order_id = job.order_id, %error, seconds, "receipt failed");
    // apalis-sqlite 1.4 ignores `RetryAfterError` and tries again at once, but it respects `run_at`.
    sqlx::query("update Jobs set run_at = unixepoch() + $1 where id = $2")
        .bind(seconds)
        .bind(id.to_string())
        .execute(&*pool)
        .await?;
    Err(error)
}

/// Safe to repeat: the primary key keeps one receipt for each order.
async fn send(pool: &SqlitePool, order_id: i64) -> Result<(), BoxDynError> {
    sqlx::query!(
        "insert into receipts (order_id) values ($1) on conflict do nothing",
        order_id,
    )
    .execute(pool)
    .await?;
    Ok(())
}
```

### `src/bin/worker.rs`

```rust
//! Runs the background jobs, apart from the API.

use anyhow::Context;
use api::{db, receipts};
use tokio::signal::unix::{SignalKind, signal};

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt().json().init();
    let url = std::env::var("DATABASE_URL").context("DATABASE_URL is missing")?;
    let pool = db::connect(&url).await?;
    receipts::setup(&pool).await?;

    let mut terminate = signal(SignalKind::terminate()).context("SIGTERM handler")?;
    receipts::work(pool, async move {
        tokio::select! {
            _ = terminate.recv() => {}
            _ = tokio::signal::ctrl_c() => {}
        }
        tracing::info!("shutting down");
    })
    .await
}
```

## Changes

Remove the lines with `-`, and add the lines with `+`. CI applies these blocks too.

### Change `Cargo.toml`

With two binaries, `cargo run` needs to know which one is the default.

```diff
 name = "api"
+default-run = "api"
```

### Change `src/lib.rs`

```diff
 pub mod notes;
+pub mod receipts;
```

### Change `src/db.rs`

apalis records its migrations in the same table as the project. Without this change, the API does not
start for the second time.

```diff
-    sqlx::migrate!()
-        .run(&pool)
-        .await
-        .context("apply migrations")?;
+    let mut migrations = sqlx::migrate!();
+    // apalis records its own migrations in the same table.
+    migrations.set_ignore_missing(true);
+    migrations.run(&pool).await.context("apply migrations")?;
```

### Change `src/main.rs`

The API creates the job tables too, because it saves jobs.

```diff
-use api::{config::Config, db};
+use api::{config::Config, db, receipts};
@@
     let pool = db::connect(&config.database_url).await?;
+    receipts::setup(&pool).await?;
```

### Change `justfile`

```diff
 openapi:
     UPDATE_OPENAPI=1 cargo test --test openapi
+
+# Start a program with the settings in .env: `just run api` or `just run worker`.
+run name:
+    cargo build --bin {{name}}
+    set -a && . ./.env && set +a && exec ./target/debug/{{name}}
```

### Change `Dockerfile`

```diff
-    cargo build --release --locked && cp target/release/api /api
+    cargo build --release --locked && cp target/release/api target/release/worker /
@@
 COPY --from=build /api /api
+COPY --from=build /worker /worker
```

### Change `compose.yaml`

The worker is the same image with the settings of the API, and more time to finish a job.

```diff
 services:
+  worker:
+    extends: { service: api }
+    entrypoint: /worker
+    stop_grace_period: 40s
+
```

## Tests

### `tests/receipts.rs`

```rust
use std::{
    process::{Child, Command},
    str::FromStr,
    time::Duration,
};

use api::{db, receipts};
use sqlx::{SqlitePool, sqlite::SqliteConnectOptions};
use tempfile::{TempDir, tempdir};
use tokio::{sync::oneshot, task::JoinHandle, time::sleep};

const RECEIPTS: &str = "select count(*) from receipts";
const JOBS: &str = "select count(*) from Jobs";
const DONE: &str = "select count(*) from Jobs where status = 'Done'";

/// The file disappears when the test drops the directory.
struct Database {
    pool: SqlitePool,
    url: String,
    _directory: TempDir,
}

impl Database {
    async fn open() -> Self {
        let directory = tempdir().unwrap();
        let url = format!("sqlite://{}", directory.path().join("app.db").display());
        let pool = db::connect(&url).await.unwrap();
        receipts::setup(&pool).await.unwrap();
        Self {
            pool,
            url,
            _directory: directory,
        }
    }
}

async fn new_order(pool: &SqlitePool) -> i64 {
    sqlx::query_scalar("insert into orders default values returning id")
        .fetch_one(pool)
        .await
        .unwrap()
}

async fn enqueue(pool: &SqlitePool, order_id: i64) {
    let mut connection = pool.acquire().await.unwrap();
    receipts::enqueue(&mut connection, order_id).await.unwrap();
}

async fn execute(pool: &SqlitePool, sql: &'static str) {
    sqlx::query(sql).execute(pool).await.unwrap();
}

async fn count(pool: &SqlitePool, sql: &'static str) -> i64 {
    sqlx::query_scalar(sql).fetch_one(pool).await.unwrap()
}

async fn wait_for(pool: &SqlitePool, sql: &'static str, expected: i64) {
    for _ in 0..450 {
        if count(pool, sql).await == expected {
            return;
        }
        sleep(Duration::from_millis(100)).await;
    }
    panic!("not {expected} after 45 seconds: {sql}");
}

/// Returns when another process has held the write lock for a whole second.
async fn wait_until_blocked(url: &str) {
    let options = SqliteConnectOptions::from_str(url).unwrap();
    let pool = SqlitePool::connect_with(options.busy_timeout(Duration::from_secs(1)))
        .await
        .unwrap();
    for _ in 0..200 {
        if pool.begin_with("begin immediate").await.is_err() {
            return;
        }
        sleep(Duration::from_millis(100)).await;
    }
    panic!("the worker did not start the job");
}

struct Worker {
    stop: oneshot::Sender<()>,
    task: JoinHandle<anyhow::Result<()>>,
}

impl Worker {
    fn start(pool: &SqlitePool) -> Self {
        let (stop, stopped) = oneshot::channel();
        let work = receipts::work(pool.clone(), async {
            let _ = stopped.await;
        });
        Self {
            stop,
            task: tokio::spawn(work),
        }
    }

    async fn stop(self) {
        self.stop.send(()).unwrap();
        self.task.await.unwrap().unwrap();
    }
}

/// The real binary. It gets `SIGKILL` when the test drops it.
struct Process(Child);

impl Process {
    fn start(url: &str) -> Self {
        let child = Command::new(env!("CARGO_BIN_EXE_worker"))
            .env("DATABASE_URL", url)
            .spawn()
            .unwrap();
        Self(child)
    }
}

impl Drop for Process {
    fn drop(&mut self) {
        self.0.kill().unwrap();
        self.0.wait().unwrap();
    }
}

#[tokio::test]
async fn two_workers_can_start_together() {
    async fn start(url: &str) -> anyhow::Result<()> {
        receipts::setup(&db::connect(url).await?).await
    }
    for _ in 0..10 {
        let directory = tempdir().unwrap();
        let url = format!("sqlite://{}", directory.path().join("app.db").display());
        let (first, second) = tokio::join!(start(&url), start(&url));
        first.unwrap();
        second.unwrap();
    }
}

#[tokio::test]
async fn starts_again_with_both_lists_of_migrations() {
    let database = Database::open().await;
    let pool = db::connect(&database.url).await.unwrap();
    receipts::setup(&pool).await.unwrap();
    // 2 is `full`: a commit survives a power failure.
    assert_eq!(count(&pool, "pragma synchronous").await, 2);
}

#[tokio::test]
async fn saves_the_job_only_when_the_order_commits() {
    let Database {
        pool, _directory, ..
    } = Database::open().await;
    let order_id = new_order(&pool).await;

    let mut transaction = pool.begin_with("begin immediate").await.unwrap();
    receipts::enqueue(&mut transaction, order_id).await.unwrap();
    transaction.rollback().await.unwrap();
    assert_eq!(count(&pool, JOBS).await, 0);

    let mut transaction = pool.begin_with("begin immediate").await.unwrap();
    receipts::enqueue(&mut transaction, order_id).await.unwrap();
    transaction.commit().await.unwrap();
    assert_eq!(count(&pool, JOBS).await, 1);
}

#[tokio::test]
async fn a_repeated_job_has_one_effect() {
    let Database {
        pool, _directory, ..
    } = Database::open().await;
    let order_id = new_order(&pool).await;
    enqueue(&pool, order_id).await;
    enqueue(&pool, order_id).await;

    let worker = Worker::start(&pool);
    wait_for(&pool, DONE, 2).await;
    worker.stop().await;
    assert_eq!(count(&pool, RECEIPTS).await, 1);
}

#[tokio::test]
async fn waits_before_it_tries_again_and_then_gives_up() {
    let Database {
        pool, _directory, ..
    } = Database::open().await;
    // The order does not exist, so the foreign key rejects the receipt.
    enqueue(&pool, 404).await;

    let worker = Worker::start(&pool);
    let waiting = "select count(*) from Jobs
        where status = 'Failed' and attempts = 1 and run_at > unixepoch()";
    wait_for(&pool, waiting, 1).await;
    execute(
        &pool,
        "update Jobs set attempts = max_attempts - 1, run_at = 0",
    )
    .await;
    let abandoned = "select count(*) from Jobs
        where status = 'Failed' and attempts = max_attempts";
    wait_for(&pool, abandoned, 1).await;
    worker.stop().await;
}

#[tokio::test]
async fn gives_up_on_a_job_that_kills_its_worker() {
    let Database {
        pool, _directory, ..
    } = Database::open().await;
    let order_id = new_order(&pool).await;
    enqueue(&pool, order_id).await;
    // What apalis leaves in the table when the fifth worker dies with this job.
    execute(&pool, "update Jobs set attempts = max_attempts").await;

    let worker = Worker::start(&pool);
    let killed = "select count(*) from Jobs where status = 'Killed'";
    wait_for(&pool, killed, 1).await;
    worker.stop().await;
    assert_eq!(count(&pool, RECEIPTS).await, 0);
}

#[tokio::test]
async fn an_invalid_job_does_not_stop_the_others() {
    let Database {
        pool, _directory, ..
    } = Database::open().await;
    enqueue(&pool, 1).await;
    enqueue(&pool, 1).await;
    execute(
        &pool,
        "update Jobs set job = case when id = (select min(id) from Jobs)
         then cast('{\"version\": 99, \"order_id\": 1}' as blob)
         else cast('\"text\"' as blob) end",
    )
    .await;
    let order_id = new_order(&pool).await;
    enqueue(&pool, order_id).await;

    let worker = Worker::start(&pool);
    wait_for(
        &pool,
        "select count(*) from Jobs where status = 'Killed'",
        2,
    )
    .await;
    wait_for(&pool, DONE, 1).await;
    worker.stop().await;
}

#[tokio::test]
async fn another_worker_finishes_the_job_of_a_killed_one() {
    let Database {
        pool,
        url,
        _directory,
    } = Database::open().await;
    let order_id = new_order(&pool).await;
    enqueue(&pool, order_id).await;

    // This trigger never ends, so it holds the first worker in the middle of the job.
    execute(
        &pool,
        "create trigger endless before insert on receipts begin
             select count(*) from (
                 with recursive n (x) as (select 1 union all select x + 1 from n) select x from n
             );
         end",
    )
    .await;
    let first = Process::start(&url);
    wait_until_blocked(&url).await;
    drop(first);
    execute(&pool, "drop trigger endless").await;
    assert_eq!(count(&pool, RECEIPTS).await, 0);

    let _second = Process::start(&url);
    let finished = "select count(*) from Jobs where status = 'Done' and attempts = 2";
    wait_for(&pool, finished, 1).await;
    assert_eq!(count(&pool, RECEIPTS).await, 1);
}
```
