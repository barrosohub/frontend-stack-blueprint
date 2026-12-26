---
title: "Cloudflare Containers (Rust APIs)"
version: "4.4.1"
updated: "2026-12-26"
tier: 2
---

# Cloudflare Containers

The next step after [your own server](own-server.md), which is the default host for a Rust API. Cloudflare
runs Rust in two ways, and they support different crates. Limits and prices on this page were read on 2026-12-25.

## Choose where the API runs

| Question                            | Containers                             | Workers (`worker` crate)                                     | Own server     |
| ----------------------------------- | -------------------------------------- | ------------------------------------------------------------ | -------------- |
| How does the code run?              | Native Linux binary in an image        | Compiled to WebAssembly                                      | The same image |
| Does the default Rust stack work?   | Yes                                    | No: there is no tokio runtime, and sqlx does not work        | Yes            |
| Which Postgres client?              | sqlx                                   | `tokio-postgres` over a Workers socket                       | sqlx           |
| How fast is the first request?      | Often 1–3 s after a stop               | Milliseconds; startup is limited to 1 s                      | Always on      |
| How much memory?                    | 256 MiB to 24 GiB                      | 128 MB                                                       | Yours          |
| How long may a request use the CPU? | No limit per request                   | 10 ms on the free plan; 30 s by default and up to 5 min paid | No limit       |
| Who adds instances under load?      | You, in the Worker                     | Cloudflare                                                   | You            |
| Which plan?                         | Workers Paid, US$5 a month, plus usage | Free or paid                                                 | None           |

- Use **[your own server](own-server.md)** by default. It starts at zero, with the default stack.
- Use **Containers** when nobody can operate a server, or when that time costs more than the plan.
- Use **Workers** for a small API when every crate compiles to `wasm32-unknown-unknown`.
  axum can route requests there, but the Worker receives them, not a TCP listener.

### Start for free

Containers has no free plan. [Your own server](own-server.md) runs the same image for free. Workers is free
too, for a small API, but without tokio and sqlx, and with 10 ms of CPU for each request.

## Containers: what to plan for

- **The scheduling policy is a beta.** Cloudflare deprecated the `default` policy, and its
  replacement, `durable_object`, is a public beta. The policy of an application cannot be
  changed later, so a new project should not start on the deprecated one. If your project
  cannot depend on a beta, use your own server: the image is the same.
- **Architecture:** only `linux/amd64` images run on Containers. Build with `--platform linux/amd64`, or
  in CI when your computer has an Arm processor.
- **A Worker comes first.** It receives the request, picks an instance, and starts it.
- **No autoscaling.** The template sends each request to a random instance of a fixed
  pool. Change `INSTANCES` when the load changes.
- **The disk is temporary.** It is empty again after each stop. Keep data in a database or
  in R2.
- **An instance can stop at any time.** Cloudflare can send `SIGTERM` first, and the time to
  finish is not fixed. The template finishes open requests and then exits.
- **No preview URLs** for a Worker that has a container. Test a change in a second Worker
  with another name.

### Cost

Memory and disk are billed while an instance runs, and CPU only while it works. One
instance that never stops costs about US$2 a month as `lite` (256 MiB) and US$7 as `basic`
(1 GiB), plus the plan, CPU, egress, and the use of the Worker and its Durable Object. These are our estimates from the
[price table](https://developers.cloudflare.com/containers/platform/pricing/). An instance
that sleeps costs nothing, but the next request waits for a cold start.

## Workers: what to plan for

- The `worker` crate brings chrono, which the template's `deny.toml` rejects. Allow it for that crate
  only, in a project that runs on Workers:

  ```toml
  [bans]
  deny = [{ crate = "chrono", use-instead = "jiff", wrappers = ["worker"] }]
  ```

- The `rust-api` profile requires `tokio` and `tracing`, and this path has neither. Record a decision for
  `rust-api.runtime` and for `rust-api.tracing` in `blueprint.config.json`.
- Turn off default features that need an operating system, for example
  `axum = { version = "0.8.9", default-features = false }`.
- A `panic` aborts the instance and the other requests on it. Recovering from it needs a
  build mode that uses nightly Rust.
- An experimental mode runs tokio and sqlx. It needs a Rust beta and a patched tokio, so it
  is [under evaluation](../backlog/under-evaluation.md).

## Deploy

The [Rust API template](../templates/rust-api.md#cloudflare-containers) has the image, the
Worker, and `wrangler.jsonc`. CI builds the image, starts it, stops it with `SIGTERM`, and
validates the Worker with `wrangler deploy --dry-run`. The blueprint has not measured a
real deployment.

To serve a React app from the same Worker, add its files as static assets, as in
[React and Rust in one repository](../templates/react-rust.md#deploy).

## References

- [Rust on Workers](https://developers.cloudflare.com/workers/languages/rust/) and
  [supported crates](https://developers.cloudflare.com/workers/languages/rust/crates/)
- [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
- [Containers limits](https://developers.cloudflare.com/containers/platform/limits/) and
  [questions](https://developers.cloudflare.com/containers/faq/)
- [Scheduling policy](https://developers.cloudflare.com/containers/configuration/scheduling-policy/)
