---
title: "Queues and Background Jobs (optional)"
version: "4.6.0"
updated: "2026-12-26"
tier: 1
---

# Queues and Background Jobs (optional)

Add a queue only when the work cannot finish inside the request. Then choose by where the project
runs and what it already has. The decision is [ADR-046](../docs/adr/0020-queues-and-background-jobs.md).

- **Job:** work that runs outside the request, such as sending a receipt.
- **Queue:** the list of jobs that wait for a worker.
- **Dead-letter queue:** where a job goes when it keeps failing, so that a person can look at it.

## Choose from the need

| Need                                                           | Choice                                                                               | Status                |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------ | --------------------- |
| The work finishes in a few seconds, and the user can wait      | No queue                                                                             | Default               |
| One short step, in a project on Cloudflare                     | **Cloudflare Queues**                                                                | Default for this need |
| Several steps, or a wait for a person or a date, on Cloudflare | **Cloudflare Workflows**                                                             | Default for this need |
| Jobs in Rust with Postgres, on a server that is always on      | **apalis**                                                                           | Default for this need |
| Jobs in Rust with SQLite, on one server                        | **apalis**                                                                           | Default for this need |
| Jobs in a TypeScript server that already uses Postgres         | **pg-boss**                                                                          | Supported option      |
| Jobs in Go                                                     | On Cloudflare, Queues with a small Worker. In Postgres, none yet: River is below 1.0 | Under evaluation      |
| Several steps outside Cloudflare                               | No default yet                                                                       | Under evaluation      |
| Messages between several independent services                  | No default yet: NATS JetStream or RabbitMQ                                           | Only with a real case |
| Many consumers that read a long history again                  | No default yet: Kafka                                                                | Only with a real case |

Templates: [Cloudflare Queues and Workflows](../templates/cloudflare-queues.md),
[jobs in Rust](../templates/rust-jobs.md), also [with SQLite](../templates/rust-sqlite-jobs.md), and
[jobs in TypeScript](../templates/postgres-jobs.md).

A project that already runs Redis, RabbitMQ, or another queue keeps it.

### Why Postgres comes before a broker

- The job is saved in the same transaction as the data. With a separate broker, one can succeed
  while the other fails, and the project needs an outbox table to fix that.
- A broker is one more server to pay for, update, and watch.

### When Postgres is the wrong place

- **The database must sleep to stay free.** A worker asks for jobs all the time, so
  [Neon Free never pauses](../guides/cost.md#free-limits-that-matter-here) and uses its month in about
  17 days.
- **The container sleeps.** A Cloudflare Container that sleeps does not run jobs. Use Cloudflare Queues,
  with a small Worker that calls the Rust API.

## Cost

Read on the official pages on 2026-12-25. Check again before you depend on a number.

|                          | Cloudflare Queues                                                                                           | Cloudflare Workflows                                                                | Jobs in Postgres                      |
| ------------------------ | ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------- |
| Free                     | [10,000 operations a day](https://developers.cloudflare.com/queues/platform/pricing/), about 3,300 messages | [3,000 steps a day](https://developers.cloudflare.com/workflows/reference/pricing/) | Yes, on the Postgres that you have    |
| A message or state lives | 24 hours on the free plan, up to 14 days on the paid plan                                                   | 3 days after the end on the free plan                                               | Until you delete it                   |
| Next price               | Workers Paid, $5 a month: 1 million operations, then $0.40 per million                                      | Workers Paid: 500,000 steps, then $0.80 per 100,000                                 | A larger database                     |
| While idle               | Nothing                                                                                                     | Nothing                                                                             | One process, and queries all the time |
| Who operates it          | Cloudflare                                                                                                  | Cloudflare                                                                          | You                                   |
| How to leave             | Move the handler; it only calls the API                                                                     | Rewrite the steps                                                                   | Move the handler                      |

Idle use of the two templates, in one minute without jobs on our machine: the Rust worker made 74
transactions and used 15 MB, and the TypeScript worker made 152 and used 108 MB. This is one
measurement, not a benchmark.

## Rules

These hold for every choice:

1. **Write each job so that it can run twice.** Every option here can deliver a job again. Protect the
   effect with a primary key, or send a key that the other service remembers.
2. **Limit the attempts, and wait longer between them.** Do not retry what can never succeed, such as an
   unknown format.
3. **Watch the jobs that failed for the last time.** Without a dead-letter queue, Cloudflare Queues
   [deletes them](https://developers.cloudflare.com/queues/configuration/dead-letter-queues/).
4. **Send an identifier, not the data.** The worker reads the current data. Never put a secret or
   personal data in a message.
5. **Validate each message as untrusted input,** and give its format a version.
6. **Give each attempt a time limit, and know when a dead worker's job runs again.** Test it by killing a
   worker in the middle of a job. The defaults are long: 5 minutes in apalis, and 15 in pg-boss.
7. **Do not depend on the order** of the messages.
8. **Alert on the age of the oldest job,** not only on how many wait.
9. **Finish the current jobs on `SIGTERM`,** and take no other.

## Not chosen

| Technology              | Why                                                                                                                                                                                                              |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Temporal                | A server to run or a paid service. Look at it when a long process outside Cloudflare proves the need                                                                                                             |
| DBOS                    | A candidate for several steps in Postgres. Its Rust crate is below 1.0, and Python comes in 4.7                                                                                                                  |
| Graphile Worker, BullMQ | They do the same work as pg-boss. BullMQ also needs Redis                                                                                                                                                        |
| NATS JetStream          | A good first candidate for a broker. By default it confirms a message before it is safe on disk: [Jepsen lost confirmed messages](https://jepsen.io/analyses/nats-2.12.1). Read its `sync_interval` option first |

See the [research](../docs/research/2026-12-messaging-and-queues.md) for versions and the full list.
