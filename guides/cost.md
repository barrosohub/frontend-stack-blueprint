---
title: "Choose by Cost"
updated: "2026-12-26"
tier: 2
---

# Choose by Cost

This page shows how to apply the [manifesto](../MANIFESTO.md): how to add up a stack, and how to compare
two options.

> **Lowest total cost, starting at zero.** Start with no new component, or with a permanent free tier.
> When zero is not possible, choose the lowest total cost over the life of the project. A paid option
> wins when it delivers more for the resources it uses.

Cost never justifies data loss, a security gap, or an unmaintained dependency.

## Climb one step at a time

| Step | Meaning                          | Example                                            |
| ---- | -------------------------------- | -------------------------------------------------- |
| 0    | No new component                 | Finish the work inside the request; a SQLite file  |
| 1    | A permanent free tier            | Workers, D1, or Queues on the free plan; Neon Free |
| 2    | A low fixed price                | Workers Paid, US$5 a month; a small server         |
| 3    | Pay for use, with a budget alert | Containers after the usage that the plan includes  |
| 4    | A dedicated service              | Only after a measurement shows that you need it    |

Before you climb, write down which limit you reached, or which requirement needs the next step.

## What a recommendation must say

1. The free option, or why there is none.
2. The limit that ends it, and what happens then: an error, a pause, or a bill.
3. The next step and its price.
4. What it uses while idle, such as memory and database queries.
5. Who updates it, makes the backups, and answers when it fails.
6. How to leave it.
7. The official source, and the date when you read it.

## Complete stacks at zero

A free part is not enough: add up the whole stack. An agent that proposes a new stack shows a table like
this one, with the total. Read on 2026-12-26; the sources are in [the next section](#free-limits-that-matter-here).

| Stack                     | Parts                                                                                         | Total | First limit                                                                                                                                                   | Next price                                                         |
| ------------------------- | --------------------------------------------------------------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Website                   | React on Workers static assets                                                                | $0    | 20,000 files in a version, and 25 MiB for each file                                                                                                           | Workers Paid, $5 a month: 100,000 files                            |
| Small app on Cloudflare   | React, a Worker, D1, and Queues                                                               | $0    | A day has about 3,300 messages, 100,000 requests, and 100,000 rows written in D1. Then errors until 00:00 UTC                                                 | Workers Paid, $5 a month for all of them                           |
| App with a Rust API       | React on Workers, Rust with SQLite on [your own server](../targets/own-server.md), and Tunnel | $0 \* | 100,000 API requests a day through the Worker. Then errors until 00:00 UTC                                                                                    | Workers Paid, $5 a month                                           |
| App with managed Postgres | React, a Worker, and Neon Free                                                                | $0    | 1 GB, and then writes fail. Or 100 CU-hours, which are 400 hours a month at the smallest size, or 5 GB sent, and then the database stops until the next month | Neon Launch: $0.106 for each CU-hour and $0.35 for each GB a month |

\* Only with a machine that you already have, or a free one. The tunnel also needs a domain.

**Almost always outside the total:** the domain, the use of AI models, and e-mail in volume.

**Some parts share a limit.** A request that a Worker forwards to your API, and each start of a Workflow, count as
requests of Workers. One Workers Paid plan raises the limits of Workers, D1, Queues, and Workflows
together, so count it once.

**Example: managed Postgres for a process that never stops.** The free plan does not hold it: 0.25 CU for
730 hours is 183 CU-hours, and the plan has 100. On Neon Launch that is about $19 a month, plus storage.
SQLite or Postgres on your own server costs $0 and your time.

## When zero is not possible

Compare the options in the same test, with the load that the project expects:

- the price of a month, and of a million operations
- CPU for each operation, memory at rest and under load, disk, and network
- what it costs while nobody uses it
- the hours to update it, back it up, and answer when it fails. Count hours; do not invent a price for them
- the cost to leave it

Between two options that meet the target and are safe, the lowest total cost wins. In a tie, the one that
uses fewer resources wins, and then the one with fewer parts.

## Free limits that matter here

Read on 2026-12-26. Check the source before you depend on a number.

| Service                                                                      | Free limit                                                                               | Good to know                                                      |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| [Workers](https://developers.cloudflare.com/workers/platform/limits/)        | 100,000 requests a day, 10 ms of CPU each, 128 MB                                        | Requests for static files are free and unlimited                  |
| [Queues](https://developers.cloudflare.com/queues/platform/pricing/)         | 10,000 operations a day, kept for 24 hours                                               | A message takes about 3 operations, so about 3,300 messages a day |
| [Workflows](https://developers.cloudflare.com/workflows/reference/pricing/)  | 3,000 steps a day                                                                        | Uses the request limit of Workers too                             |
| [D1](https://developers.cloudflare.com/d1/platform/pricing/)                 | 10 databases of up to 500 MB, 5 GB in all; 5 million rows read and 100,000 written a day | SQLite, not Postgres                                              |
| [R2](https://developers.cloudflare.com/r2/pricing/)                          | 10 GB, 1 million writes and 10 million reads a month                                     | No charge for downloads                                           |
| [Containers](https://developers.cloudflare.com/containers/platform/pricing/) | None                                                                                     | Needs Workers Paid                                                |
| [Neon](https://neon.com/docs/introduction/plans)                             | 100 CU-hours a month, 1 GB, and 5 GB of downloads a month for each project               | It pauses after 5 idle minutes; see below                         |
| [KV](https://developers.cloudflare.com/kv/platform/pricing/)                 | 100,000 reads and 1,000 writes a day, 1 GB                                               | A read can be up to a minute old                                  |
| [Hyperdrive](https://developers.cloudflare.com/hyperdrive/platform/pricing/) | 100,000 queries a day                                                                    | Only from a Worker                                                |
| Your own server                                                              | SQLite or Postgres, with no limit but the disk                                           | You make the backups and the updates                              |

**A worker that polls Postgres keeps Neon awake.** At the smallest size, 0.25 CU, a database that never
pauses uses the 100 hours in about 17 days. On the free plan, use Cloudflare Queues for background work.

## A free host for Rust

[Your own server](../targets/own-server.md) is the default. Cloudflare Tunnel publishes the API on every
plan, including the free one, and the server opens no port. The price is your time: updates, backups, and
alerts. [Cloudflare Containers](../targets/cloudflare-containers.md) takes most of that work, and needs a
paid plan.
