---
title: "Choose by Cost"
updated: "2026-12-26"
tier: 2
---

# Choose by Cost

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

## A free host for a backend

[Cloudflare Containers](../targets/cloudflare-containers.md) needs a paid plan. The
[page about hosting](../targets/cloudflare-containers.md#start-for-free) has the two free ways to
run a Rust API. For Go, only your own server is free, because Go has no direct support on Workers.

With your own server, publish the API through [Cloudflare Tunnel](https://developers.cloudflare.com/tunnel/).
It is available on every plan, including the free one. The server opens no port to the internet, and the
traffic to Cloudflare uses the
[post-quantum key exchange](../stack/security.md#post-quantum-key-exchange) without a change in the API.
