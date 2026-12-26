---
title: "Backend and Tools in Rust"
version: "4.5.0"
updated: "2026-12-26"
tier: 1
---

# Backend and Tools in Rust

> For Rust APIs, command-line tools, MCP servers, and libraries. The rules and the full
> version table are in the [Rust guide](../agents/rust.md). This page explains the choices.
> The decision is [ADR-035](../docs/adr/0009-rust-stack.md).

Start an API from the [Rust API template](../templates/rust-api.md). A tool or a library
uses the same `rust-toolchain.toml`, `deny.toml`, `[lints]`, and checks, without the HTTP
crates.

## Choices

| Need            | Default                      | Why                                                                                                 | Alternative                                  |
| --------------- | ---------------------------- | --------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| HTTP            | axum, tower-http             | The tokio team maintains it, and middleware comes from tower instead of a framework of its own      | actix-web; Loco for a full-stack application |
| Errors          | thiserror, anyhow            | Callers match on typed errors; startup code only needs context                                      |                                              |
| Relational data | sqlx                         | Checks each query against the real schema at compile time                                           | SeaORM, when the team wants an ORM           |
| Dates           | jiff                         | Time zones are part of the types; chrono is unmaintained (RUSTSEC-2026-0543) and banned             |                                              |
| API contract    | utoipa                       | The OpenAPI file comes from the code, so it cannot describe another API                             |                                              |
| Login           | axum-login, tower-sessions   | The browser only holds an `HttpOnly` cookie, and a session can be revoked                           |                                              |
| External login  | openidconnect                | Implements the protocol checks (state, nonce, PKCE) for any OpenID provider                         |                                              |
| Logs            | tracing                      | axum, tower-http, and sqlx already emit to it                                                       |                                              |
| Tests           | cargo-nextest, plus doctests | Runs each test in its own process; it does not run documentation tests, so `cargo test --doc` stays |                                              |
| Dependencies    | cargo-deny                   | Covers advisories, licenses, banned crates, and sources with one policy file                        |                                              |

## Crates below 1.0

axum, sqlx, tracing, and others are still below 1.0. They are accepted because
`stack.yaml` records a reason for each and keeps its range inside one minor. Cargo helps:
`axum = "0.8.9"` never resolves to `0.9`. Read the changelog before you move to a new
minor, and upgrade `axum-login`, `tower-sessions`, and `tower-sessions-sqlx-store`
together.

## Structure

```text
src/
  main.rs      startup, shutdown, and nothing else
  lib.rs       builds the router; tests call it
  config.rs    environment, read once
  error.rs     the error type that every handler returns
  clock.rs     a feature: routes, types, logic, and unit tests
tests/         calls the router over HTTP types
```

- A feature is one module. When it grows, turn `clock.rs` into `clock/mod.rs` with
  private modules inside.
- With a React app in the same repository, the crate lives in `apps/api`. The
  [template](../templates/react-rust.md) shows the layout and the shared contract.
- A second program of the same crate, such as a job worker, goes in `src/bin/`. Create a workspace only when a
  second crate appears.
- Put lints, edition, and dependency versions in `[workspace.lints]`,
  `[workspace.package]`, and `[workspace.dependencies]` once a workspace exists.

## Errors

A handler returns one error type that becomes a response. An expected failure has its own
variant and a stable `code`. Everything else becomes `Internal`: the log gets the cause,
and the client gets "internal error". `error.rs` in the template shows it.

Clippy reports `unwrap` outside tests. Use `expect` only for something that the code just
proved, never for input or I/O.

## Async

- `tokio::task::spawn_blocking` is for slow synchronous work, such as password hashing or
  reading a large file. A handler that blocks stops other requests on the same thread.
- Do not keep a `std::sync::Mutex` guard across an `.await`. Copy what you need out of it.
- Give outgoing calls a timeout too. The template already limits incoming requests.

## Login

- Store sessions on the server with `tower-sessions-sqlx-store`. The cookie is `HttpOnly`,
  `Secure`, and `SameSite=Lax`, and holds only an identifier.
- `SameSite=Lax` does not replace a check on state-changing requests. Accept only JSON, and
  verify the `Origin` header when another site shares your domain.
- Change the session identifier at login. axum-login does this; keep it when you write your
  own flow.
- openidconnect fails the template's `deny.toml` for two reasons, and there is no release
  without them yet. Add both exceptions only when you use the crate:

  ```toml
  [advisories]
  ignore = [
      # Leaks RSA private keys through timing. A login client only verifies signatures,
      # with public keys. Remove this if the project signs tokens with RSA.
      { id = "RUSTSEC-2023-0071", reason = "openidconnect only verifies signatures here" },
  ]

  [bans]
  deny = [
      { crate = "chrono", use-instead = "jiff", wrappers = ["openidconnect", "oauth2"] },
      { crate = "ring", use-instead = "aws-lc-rs", reason = "no post-quantum key exchange" },
  ]
  ```

- The HTTP client inside openidconnect uses `ring`. Leave it out, and pass your own:

  ```sh
  cargo add openidconnect@4 --no-default-features
  cargo add reqwest@0.13
  ```

  ```rust
  use openidconnect::{HttpRequest, HttpResponse, http};
  use reqwest::{Client, redirect::Policy};

  /// Without redirects: they could send a request to an internal address.
  pub fn client() -> reqwest::Result<Client> {
      Client::builder().redirect(Policy::none()).build()
  }

  pub async fn send(client: Client, request: HttpRequest) -> reqwest::Result<HttpResponse> {
      let answer = client.execute(request.try_into()?).await?;
      let (status, headers) = (answer.status(), answer.headers().clone());
      let mut response = http::Response::new(answer.bytes().await?.to_vec());
      *response.status_mut() = status;
      *response.headers_mut() = headers;
      Ok(response)
  }
  ```

  Call it with `&move |request| send(client.clone(), request)` where openidconnect asks for an
  HTTP client.

## TLS

Use rustls with `aws-lc-rs`. It offers the
[post-quantum key exchange](security.md#post-quantum-key-exchange), and `ring` does not. Cargo joins the
features that all crates ask for: if one of them turns on `tls-rustls` in sqlx, every connection of the
project uses `ring`. That is why the template's `deny.toml` rejects it.

SeaORM has no feature for `aws-lc-rs`. Turn off its default features, choose `runtime-tokio`, and take TLS
from sqlx, as [stack.yaml](../stack.yaml) shows. Loco always brings `ring`, so a project that uses it needs
a recorded exception.

`aws-lc-rs` compiles C code, so the build needs a C compiler. The image in the template has one.

## Background Jobs

Read [Queues and Background Jobs](messaging.md) first. With Postgres and a server that is always on,
use apalis and start from the [template](../templates/rust-jobs.md). The jobs can live in
[SQLite](../templates/rust-sqlite-jobs.md) too. On Cloudflare, use Queues, with a
small Worker that calls the API.

## MCP Servers

Use [rmcp](https://github.com/modelcontextprotocol/rust-sdk), the official SDK, without its default
features. They bring chrono, which the template's `deny.toml` rejects. For a server over stdio, start from the
[template](../templates/rust-mcp.md):

```toml
rmcp = { version = "3.17.0", default-features = false, features = ["server", "macros", "transport-io"] }
```

## Security

`unsafe` is forbidden and cargo-deny covers known advisories, but neither sees a missing
authorization check. Follow the [security review guide](../guides/security-review.md) when a
change touches login, permissions, uploads, secrets, payments, or personal data.

## Hosting

[Your own server](../targets/own-server.md) is the default: it starts at zero, and SQLite works there. You
update it and make the backups. When nobody can do that, the same image runs on
[Cloudflare Containers](../targets/cloudflare-containers.md), which needs a paid plan.
