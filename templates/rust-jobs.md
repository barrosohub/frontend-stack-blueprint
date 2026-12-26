---
title: "Template: Background Jobs in Rust"
version: "4.5.1"
updated: "2026-12-26"
tier: 2
---

# Background Jobs in Rust Template

Adds background jobs to the [Rust with Postgres template](rust-postgres.md) with apalis. The
jobs live in the Postgres that the project already has. Read
[Queues and Background Jobs](../stack/messaging.md) first: a project on Cloudflare, or with a
database that must sleep to stay free, uses Cloudflare Queues instead.

CI runs the tests on this page against a real Postgres. One of them kills a worker in the middle
of a job.

1. Add the crates:

   ```sh
   cargo add apalis@1.5.0 --no-default-features
   cargo add apalis-postgres@1.3.0 --no-default-features --features migrate,tokio
   cargo add serde_json@1.0.157
   cargo add tokio@1.55.0 --features time
   ```

   Do not use the feature `tokio-comp` of apalis-postgres. It turns on `ring` inside sqlx, and
   then every database connection loses the
   [post-quantum key exchange](../stack/security.md#post-quantum-key-exchange).

2. Create the files below, and make the [changes](#changes) to the files of the API.
3. Move `DATABASE_URL` from the environment to a `.env` file, also in CI. See
   [why](#database_url-belongs-in-env).
4. Save the job in the transaction that saves the data, so that both commit or neither does:

   ```rust
   let mut transaction = pool.begin().await?;
   // Insert the order here, with `&mut *transaction`.
   receipts::enqueue(&mut transaction, order_id).await?;
   transaction.commit().await?;
   ```

5. Run `just run api` and, in another terminal, `just run worker`. In production, the worker is its
   own process too: start the same image with `--entrypoint /worker`.

apalis creates its tables in the `apalis` schema, with its own list of migrations. It needs the
extensions `hstore` and `pgcrypto`, which the owner of the database may create.

## `DATABASE_URL` belongs in `.env`

apalis checks its own SQL with sqlx, like the project does. When the variable is in the
environment, every crate uses it, and the build of apalis fails because the database does not have
its tables yet. A `.env` file at the root of the project reaches only the project, and apalis uses
the metadata inside its package. Keep the quotes, because an address may contain `&`:

```sh
DATABASE_URL="postgres://postgres:postgres@localhost:5432/app"
```

The file reaches only the build. A program reads the environment, so `just run` loads the file for
the program that it starts.

`cargo sqlx prepare` puts the variable in the environment again. Run clippy first, so that apalis
is already compiled. The image build needs no database, as before.

## What happens to a job

| Event                                  | Result                                                               |
| -------------------------------------- | -------------------------------------------------------------------- |
| The same job arrives twice             | One effect, because of the primary key in `receipts`                 |
| The work fails                         | It runs again after 2, 4, 8, and 16 seconds                          |
| It fails for the fifth time            | It stays in `apalis.jobs` as `Failed`                                |
| The message has an unknown format      | It stays as `Killed`, without another attempt                        |
| The work takes longer than 30 seconds  | The attempt fails                                                    |
| The worker receives `SIGTERM`          | It finishes the jobs that it started, and takes no other             |
| The worker dies in the middle of a job | Another worker runs the job after about 15 seconds without heartbeat |
| The worker dies five times with it     | It stays as `Killed`: the job itself may be what kills the worker    |

The defaults of apalis wait 5 minutes for a dead worker. Keep the job timeout, and do not block
the runtime inside a job: a worker that cannot send its heartbeat looks dead, and its job runs
twice.

Alert on these two numbers:

```sql
-- Jobs that need a person.
select count(*) from apalis.jobs
where status = 'Killed' or (status = 'Failed' and attempts >= max_attempts);

-- Age of the oldest job that waits.
select now() - min(run_at) from apalis.jobs
where status = 'Pending' and run_at <= now();
```

Finished jobs stay in the table until you delete them. Run this once a day:

```sql
delete from apalis.jobs where status = 'Done' and done_at < now() - interval '7 days';
```

## Give the worker time to stop

A job may take 30 seconds, but `docker stop` kills the container after 10. Give it more time, or each deploy
interrupts jobs: `docker run --stop-timeout 40`, or `stop_grace_period: 40s` in Docker Compose.

## Code

### `migrations/0002_receipts.sql`

```sql
create table orders (
    id bigint generated always as identity primary key
);

create table receipts (
    order_id bigint primary key references orders (id),
    sent_at timestamptz not null default now()
);
```

### `src/receipts.rs`

```rust
//! Background job that sends the receipt of an order.

use std::time::Duration;

use anyhow::Context;
use apalis::prelude::*;
use apalis_postgres::{Config, PostgresStorage, queries::push_tasks};
use jiff::Timestamp;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sqlx::{PgConnection, PgPool};
use tokio::time::timeout;

const QUEUE: &str = "receipts";
const VERSION: u8 = 1;
const MAX_ATTEMPTS: usize = 5;
const MAX_DELAY_SECONDS: u64 = 300;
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
pub async fn setup(pool: &PgPool) -> anyhow::Result<()> {
    PostgresStorage::setup(pool)
        .await
        .context("create job tables")
}

/// Saves the job in the transaction of `connection`, so both commit or neither does.
pub async fn enqueue(connection: &mut PgConnection, order_id: i64) -> anyhow::Result<()> {
    let job = serde_json::to_vec(&ReceiptJob {
        version: VERSION,
        order_id,
    })?;
    let task = TaskBuilder::new(job).max_attempts(MAX_ATTEMPTS).build();
    push_tasks(connection, QUEUE, vec![task])
        .await
        .context("save job")
}

/// Runs jobs until `stop` completes, and then finishes the ones that started.
pub async fn work<S>(pool: PgPool, stop: S) -> anyhow::Result<()>
where
    S: Future<Output = ()> + Send + 'static,
{
    let config = Config::default()
        .queue(QUEUE)
        .heartbeat_interval(HEARTBEAT)
        .missed_heartbeats(MISSED_HEARTBEATS);
    let backend = PostgresStorage::<Value>::new(&pool)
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
async fn handle(job: Value, attempt: Attempt, pool: Data<PgPool>) -> Result<(), BoxDynError> {
    // apalis counts the attempts of a worker that died, but does not stop at the limit.
    if attempt.current() > MAX_ATTEMPTS {
        return Err(AbortError::new("too many attempts").into());
    }
    // A job with another format can never succeed, so do not retry it.
    let job: ReceiptJob = serde_json::from_value(job).map_err(AbortError::new)?;
    if job.version != VERSION {
        return Err(AbortError::new("unknown job version").into());
    }
    let result = match timeout(JOB_TIMEOUT, send(&pool, job.order_id)).await {
        Ok(result) => result,
        Err(elapsed) => Err(elapsed.into()),
    };
    result.map_err(|error| {
        let exponent = attempt.current().try_into().unwrap_or(u32::MAX);
        let seconds = 2_u64.saturating_pow(exponent).min(MAX_DELAY_SECONDS);
        tracing::warn!(order_id = job.order_id, %error, seconds, "receipt failed");
        RetryAfterError::new(error, Duration::from_secs(seconds)).into()
    })
}

/// Safe to repeat: the primary key keeps one receipt for each order.
async fn send(pool: &PgPool, order_id: i64) -> Result<(), BoxDynError> {
    sqlx::query!(
        "insert into receipts (order_id) values ($1) on conflict do nothing",
        order_id,
    )
    .execute(pool)
    .await?;
    Ok(())
}
```

An external effect, such as an email, has no primary key. Send a key that the provider
remembers, such as `receipt-{order_id}`, and record the result after it.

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
    time::Duration,
};

use api::receipts;
use sqlx::{ConnectOptions, PgPool};
use tokio::{sync::oneshot, task::JoinHandle, time::sleep};

const RECEIPTS: &str = "select count(*) from receipts";
const JOBS: &str = "select count(*) from apalis.jobs";
const DONE: &str = "select count(*) from apalis.jobs where status = 'Done'";

async fn new_order(pool: &PgPool) -> i64 {
    sqlx::query_scalar("insert into orders default values returning id")
        .fetch_one(pool)
        .await
        .unwrap()
}

async fn enqueue(pool: &PgPool, order_id: i64) {
    let mut connection = pool.acquire().await.unwrap();
    receipts::enqueue(&mut connection, order_id).await.unwrap();
}

async fn count(pool: &PgPool, sql: &'static str) -> i64 {
    sqlx::query_scalar(sql).fetch_one(pool).await.unwrap()
}

async fn wait_for(pool: &PgPool, sql: &'static str, expected: i64) {
    for _ in 0..450 {
        if count(pool, sql).await == expected {
            return;
        }
        sleep(Duration::from_millis(100)).await;
    }
    panic!("not {expected} after 45 seconds: {sql}");
}

struct Worker {
    stop: oneshot::Sender<()>,
    task: JoinHandle<anyhow::Result<()>>,
}

impl Worker {
    fn start(pool: &PgPool) -> Self {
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
    fn start(pool: &PgPool) -> Self {
        let url = pool.connect_options().to_url_lossy();
        let child = Command::new(env!("CARGO_BIN_EXE_worker"))
            .env("DATABASE_URL", url.as_str())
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

#[sqlx::test]
async fn saves_the_job_only_when_the_order_commits(pool: PgPool) {
    receipts::setup(&pool).await.unwrap();
    let order_id = new_order(&pool).await;

    let mut transaction = pool.begin().await.unwrap();
    receipts::enqueue(&mut transaction, order_id).await.unwrap();
    transaction.rollback().await.unwrap();
    assert_eq!(count(&pool, JOBS).await, 0);

    let mut transaction = pool.begin().await.unwrap();
    receipts::enqueue(&mut transaction, order_id).await.unwrap();
    transaction.commit().await.unwrap();
    assert_eq!(count(&pool, JOBS).await, 1);
}

#[sqlx::test]
async fn a_repeated_job_has_one_effect(pool: PgPool) {
    receipts::setup(&pool).await.unwrap();
    let order_id = new_order(&pool).await;
    enqueue(&pool, order_id).await;
    enqueue(&pool, order_id).await;

    let worker = Worker::start(&pool);
    wait_for(&pool, DONE, 2).await;
    worker.stop().await;
    assert_eq!(count(&pool, RECEIPTS).await, 1);
}

#[sqlx::test]
async fn waits_before_it_tries_again_and_then_gives_up(pool: PgPool) {
    receipts::setup(&pool).await.unwrap();
    // The order does not exist, so the foreign key rejects the receipt.
    enqueue(&pool, 404).await;

    let worker = Worker::start(&pool);
    let waiting = "select count(*) from apalis.jobs
        where status = 'Failed' and attempts = 1 and run_at > now()";
    wait_for(&pool, waiting, 1).await;
    sqlx::query("update apalis.jobs set attempts = max_attempts - 1, run_at = now()")
        .execute(&pool)
        .await
        .unwrap();
    let abandoned = "select count(*) from apalis.jobs
        where status = 'Failed' and attempts = max_attempts";
    wait_for(&pool, abandoned, 1).await;
    worker.stop().await;
}

#[sqlx::test]
async fn gives_up_on_a_job_that_kills_its_worker(pool: PgPool) {
    receipts::setup(&pool).await.unwrap();
    let order_id = new_order(&pool).await;
    enqueue(&pool, order_id).await;
    // What apalis leaves in the table when the fifth worker dies with this job.
    sqlx::query("update apalis.jobs set attempts = max_attempts")
        .execute(&pool)
        .await
        .unwrap();

    let worker = Worker::start(&pool);
    let killed = "select count(*) from apalis.jobs where status = 'Killed'";
    wait_for(&pool, killed, 1).await;
    worker.stop().await;
    assert_eq!(count(&pool, RECEIPTS).await, 0);
}

#[sqlx::test]
async fn an_invalid_job_does_not_stop_the_others(pool: PgPool) {
    receipts::setup(&pool).await.unwrap();
    enqueue(&pool, 1).await;
    enqueue(&pool, 1).await;
    sqlx::query(
        "update apalis.jobs set job = case when id = (select min(id) from apalis.jobs)
         then convert_to('{\"version\": 99, \"order_id\": 1}', 'UTF8')
         else convert_to('\"text\"', 'UTF8') end",
    )
    .execute(&pool)
    .await
    .unwrap();
    let order_id = new_order(&pool).await;
    enqueue(&pool, order_id).await;

    let worker = Worker::start(&pool);
    let killed = "select count(*) from apalis.jobs where status = 'Killed'";
    wait_for(&pool, killed, 2).await;
    wait_for(&pool, DONE, 1).await;
    worker.stop().await;
}

#[sqlx::test]
async fn another_worker_finishes_the_job_of_a_killed_one(pool: PgPool) {
    receipts::setup(&pool).await.unwrap();
    let order_id = new_order(&pool).await;
    enqueue(&pool, order_id).await;

    // This lock holds the first worker in the middle of the job.
    let mut lock = pool.begin().await.unwrap();
    sqlx::query("lock table receipts in access exclusive mode")
        .execute(&mut *lock)
        .await
        .unwrap();
    let first = Process::start(&pool);
    let blocked = "select count(*) from pg_stat_activity
        where datname = current_database() and wait_event_type = 'Lock'";
    wait_for(&pool, blocked, 1).await;
    drop(first);
    lock.rollback().await.unwrap();
    assert_eq!(count(&pool, DONE).await, 0);

    let _second = Process::start(&pool);
    let finished = "select count(*) from apalis.jobs where status = 'Done' and attempts = 2";
    wait_for(&pool, finished, 1).await;
    assert_eq!(count(&pool, RECEIPTS).await, 1);
}
```
