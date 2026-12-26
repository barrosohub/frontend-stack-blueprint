---
title: "Messaging and Queue Candidates"
version: "4.2.0"
updated: "2026-12-25"
tier: 3
---

# Messaging and Queue Candidates

## Decision and scope

The decision is in [ADR-046](../adr/0020-queues-and-background-jobs.md), and the choices are in
[Queues and Background Jobs](../../stack/messaging.md). This page keeps the candidates that we looked
at before the trials.

Versions come from npm, PyPI, crates.io, and GitHub on 2026-12-25. We tried apalis, pg-boss, and
Cloudflare Queues and Workflows. The others were not tried.

## Start from the need

| Need                                                 | First proposal                                                                        |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Slow work that can finish inside the request         | No queue                                                                              |
| Background jobs in an app on Cloudflare Workers      | Cloudflare Queues                                                                     |
| Background jobs in an app that already has Postgres  | A job library on that Postgres                                                        |
| Several steps with waits, retries, or human approval | Cloudflare Workflows; Temporal outside Cloudflare, later replaced by "no default yet" |
| Messages between several services                    | A broker: NATS JetStream or RabbitMQ                                                  |
| Many consumers that replay a long history of events  | Kafka                                                                                 |

Postgres comes before a broker for one reason: the job is saved in the same transaction as the data.
With a separate broker, one can succeed while the other fails, and the project needs an outbox table
to fix that.

## Candidates

### Jobs in Postgres

| Language   | Candidate                                                             | Version             |
| ---------- | --------------------------------------------------------------------- | ------------------- |
| TypeScript | [pg-boss](https://github.com/timgit/pg-boss)                          | `12.43.0`           |
| TypeScript | [Graphile Worker](https://github.com/graphile/worker)                 | `0.18.1`            |
| Rust       | [apalis](https://github.com/apalis-dev/apalis) with `apalis-postgres` | `1.5.0` and `1.3.0` |
| Python     | [Procrastinate](https://github.com/procrastinate-org/procrastinate)   | `3.12.0`            |

### Brokers and streams

| Candidate                                                | Version     | TypeScript                                | Rust                  | Python                     |
| -------------------------------------------------------- | ----------- | ----------------------------------------- | --------------------- | -------------------------- |
| [NATS](https://github.com/nats-io/nats-server) JetStream | `2.15.4`    | `@nats-io/jetstream` `3.5.0`              | `async-nats` `0.53.0` | `nats-py` `2.17.0`         |
| [RabbitMQ](https://github.com/rabbitmq/rabbitmq-server)  | `4.4.2`     | `amqplib` `2.4.5`                         | `lapin` `4.13.1`      | `aio-pika` `10.2.7`        |
| [Kafka](https://github.com/apache/kafka)                 | Not checked | `@confluentinc/kafka-javascript` `1.11.1` | `rdkafka` `0.40.0`    | `confluent-kafka` `2.16.2` |

### Other options

| Candidate                                          | Version                                                | When to look at it                                    |
| -------------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------- |
| [Temporal](https://github.com/temporalio/temporal) | Server `1.33.0`; SDKs for TypeScript, Rust, and Python | Long workflows outside Cloudflare                     |
| [BullMQ](https://github.com/taskforcesh/bullmq)    | `6.9.2`                                                | The project already runs Redis or Valkey              |
| [Celery](https://github.com/celery/celery)         | `5.7.0`                                                | Python, mainly in projects that already use it        |
| [FastStream](https://github.com/ag2ai/faststream)  | `0.7.9`                                                | Python services that consume Kafka, RabbitMQ, or NATS |

Left out for new projects:

- **[KafkaJS](https://github.com/tulios/kafkajs):** the last release is from February 2023.
- **[arq](https://github.com/python-arq/arq):** in maintenance mode only.
- **[Redpanda](https://github.com/redpanda-data/redpanda):** its public repository is archived.
- **`nats` on npm:** the last release is from March 2025. The `@nats-io` packages are current.

## Rules to include

These hold for every choice, and are what agents most often forget:

1. **Repeated messages are normal.** Cloudflare Queues, like most queues, delivers at least once. Each
   consumer must give the same result when it receives a message twice.
2. **Limit retries.** Wait longer between attempts, and move a message that keeps failing to a
   dead-letter queue that someone watches.
3. **Send an identifier, not the data.** Keep messages small and without secrets or personal data.
   Cloudflare Queues accepts [128 KB](https://developers.cloudflare.com/queues/platform/limits/).
4. **Validate each message** as untrusted input, and give its format a version.
5. **Do not depend on order** unless the queue guarantees it and the project needs it.
6. **Watch the age of the oldest message**, not only the size of the queue.
7. **Finish or return the current message on shutdown.**

## What a candidate must prove

1. A template with a producer and a consumer passes tests against the real service in CI.
2. The tests cover a repeated message, a failing message, and a shutdown in the middle of the work.
3. It runs on Cloudflare Workers or Containers, or the page says which hosting it needs.
4. Its client is at 1.0, or meets the rule for [Rust crates below 1.0](../../stack/rust.md#crates-below-10).
