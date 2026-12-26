---
title: "ADR-046: Queues and Background Jobs"
version: "4.4.0"
updated: "2026-12-25"
tier: 3
---

# ADR-046: Queues and Background Jobs

- **Status:** Accepted (`2026-12-25`)
- **Related:** [Queues and Background Jobs](../../stack/messaging.md),
  [research](../research/2026-12-messaging-and-queues.md), [ADR-043](0017-lowest-total-cost.md),
  [ADR-044](0018-choose-a-stack.md)

## Context

The blueprint listed Cloudflare Queues and Workflows, without a template or rules, and had nothing for
a project outside Cloudflare. Agents tend to add a broker early, and to forget repeated messages,
failed jobs, and workers that die.

## Decision

1. **Start without a queue.** Add one only when the work cannot finish inside the request.
2. **On Cloudflare:** Queues for one short step, and Workflows for several steps or a wait. Business
   rules stay in the API, so the Worker only delivers the work.
3. **Rust with Postgres on a server that is always on:** apalis with `apalis-postgres`.
4. **An existing TypeScript server with Postgres:** pg-boss.
5. **No broker by default.** NATS JetStream, RabbitMQ, and Kafka wait for a project with a real case.
6. **Nine rules for every job,** on the page. The main one is that a job must be able to run twice.

No option is required. A project that already has a queue keeps it.

## Evidence

Each template has tests for a repeated message, a job that keeps failing, an unknown format, and a
clean stop, and CI runs them. For the two job libraries, a test also kills the worker process in the
middle of a job, and a second worker must finish it.

| Trial on 2026-12-25                     | Result                                                               |
| --------------------------------------- | -------------------------------------------------------------------- |
| apalis with Postgres, worker killed     | Recovered after 15 seconds, the limit that the template sets         |
| pg-boss, worker killed                  | Recovered in less than a minute, with the settings of the template   |
| pg-boss with a short limit only         | Took 62 seconds: it also waits for the check that runs once a minute |
| apalis with SQLite, worker killed       | Recovered after 2 seconds, with a limit of 3                         |
| Queues and Workflows, official emulator | Passed. Not tested on a real deploy                                  |

The trials also found traps that the templates avoid:

- A job that apalis cannot decode stops its whole worker, so the template decodes inside the handler.
- With `DATABASE_URL` in the environment, sqlx checks the queries inside apalis against the project's
  database, and the build fails. The template uses a `.env` file.
- `SqliteStorage::setup` turns off `synchronous`, which can corrupt the file when the power fails. A
  project that uses SQLite must run the migrations of apalis itself.

## Alternatives

- **A broker as the default:** rejected. It costs one more server, and needs an outbox table.
- **Temporal outside Cloudflare:** not now. It needs a server or a paid service.
- **DBOS:** a candidate. Its Rust crate is `0.7`, and Python support comes in 4.6.

## Consequences

- Several steps outside Cloudflare have no default yet.
- We do not claim that Workflows recovers from a stop in the middle of a step. That needs a real deploy,
  which can cost money.
- `apalis-postgres` states its license in a file, not in its manifest. cargo-deny reads it as MIT and
  shows a warning.

## Versioning

**MINOR (`4.4.0`).** It adds options and rules for new work. No existing project has to change.
