---
title: "Template: Rust API"
version: "4.5.0"
updated: "2026-12-26"
tier: 2
---

# Rust API Template

A small axum API with every check of the [`rust-api`](../profiles/rust-api.json) profile.
CI builds a project from this page, runs its checks, and starts its image. The reasons
for each choice are in [Rust](../stack/rust.md).

To use it:

1. Create the files below. Rename the crate `api` in `Cargo.toml`, in the code
   (`api::`), and in the `Dockerfile`.
2. Install the tools: `cargo install --locked cargo-nextest@0.9.154 cargo-deny@0.22.3 just`.
3. Run `just openapi`, which writes `openapi.json` and `Cargo.lock`. Commit both.
4. Run `just ci`, then `cargo run` and open <http://localhost:8080/api/clock/America/Sao_Paulo>.
5. Replace `src/clock.rs` with your first feature.

Need a React app too? Continue with [React and Rust in one repository](react-rust.md).
Need a database? [Choose one](../stack/databases.md), and add [Rust with SQLite](rust-sqlite.md) or
[Rust with Postgres](rust-postgres.md) after this works. For updates of the
crates, the toolchain, and the image, copy the Rust entries of the
[Dependabot template](dependabot.yml.md).

## Project

### `Cargo.toml`

```toml
[package]
name = "api"
version = "0.1.0"
edition = "2024"
publish = false

[dependencies]
anyhow = "1.0.105"
axum = "0.8.9"
jiff = { version = "1.1.1", features = ["serde"] }
serde = { version = "1.0.230", features = ["derive"] }
thiserror = "2.0.24"
tokio = { version = "1.55.0", features = ["macros", "net", "rt-multi-thread", "signal"] }
tower-http = { version = "0.7.1", features = ["timeout", "trace"] }
tracing = "0.1.45"
tracing-subscriber = { version = "0.3.24", features = ["env-filter", "json"] }
utoipa = "6.0.0"
utoipa-axum = "0.3.0"

[dev-dependencies]
http-body-util = "0.1.5"
serde_json = "1.0.157"
tower = { version = "0.5.3", features = ["util"] }

[lints.rust]
unsafe_code = "forbid"

[lints.clippy]
dbg_macro = "warn"
todo = "warn"
unwrap_used = "warn"

[profile.release]
lto = "thin"
strip = true
```

### `rust-toolchain.toml`

```toml
[toolchain]
channel = "1.101.0"
components = ["clippy", "rustfmt"]
```

### `clippy.toml`

```toml
allow-unwrap-in-tests = true
```

### `deny.toml`

Add a license to `allow` only after you check that the project may use it.

```toml
[advisories]
version = 2
unmaintained = "workspace"

[licenses]
version = 2
# Permissive licenses that the default crates use, including sqlx and its TLS stack.
allow = [
    "Apache-2.0",
    "BSD-3-Clause",
    "CDLA-Permissive-2.0",
    "ISC",
    "MIT",
    "Unicode-3.0",
    "Unlicense",
    "Zlib",
]
unused-allowed-license = "allow"
private = { ignore = true }

[bans]
multiple-versions = "warn"
# For openidconnect, see "Login" in the blueprint's stack/rust.md.
deny = [
    { crate = "chrono", use-instead = "jiff" },
    { crate = "ring", use-instead = "aws-lc-rs", reason = "no post-quantum key exchange" },
]

[sources]
unknown-registry = "deny"
unknown-git = "deny"
```

### `justfile`

```just
# The same checks that CI runs.
ci: format clippy test deny

format:
    cargo fmt --all --check

clippy:
    cargo clippy --workspace --all-targets --locked -- -D warnings

test:
    cargo nextest run --workspace --locked
    cargo test --workspace --doc --locked

deny:
    cargo deny check

# Run after you change a route or a schema, and commit the result.
openapi:
    UPDATE_OPENAPI=1 cargo test --test openapi
```

### `.gitignore`

```text
/target
*.env
.wrangler/
```

## Code

### `src/main.rs`

```rust
use std::net::Ipv4Addr;

use anyhow::Context;
use api::config::Config;
use tokio::{
    net::TcpListener,
    signal::unix::{SignalKind, signal},
};
use tracing_subscriber::EnvFilter;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let filter = EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info"));
    tracing_subscriber::fmt()
        .json()
        .with_env_filter(filter)
        .init();

    let config = Config::from_env()?;
    // Hosts stop a container with SIGTERM; Ctrl+C sends SIGINT.
    let mut terminate = signal(SignalKind::terminate()).context("SIGTERM handler")?;
    let shutdown = async move {
        tokio::select! {
            _ = terminate.recv() => {}
            _ = tokio::signal::ctrl_c() => {}
        }
        tracing::info!("shutting down");
    };

    let listener = TcpListener::bind((Ipv4Addr::UNSPECIFIED, config.port)).await?;
    tracing::info!(address = %listener.local_addr()?, "listening");
    let router = api::app();
    axum::serve(listener, router)
        .with_graceful_shutdown(shutdown)
        .await?;
    Ok(())
}
```

### `src/lib.rs`

````rust
//! The HTTP application, separate from `main` so that tests can call it.

pub mod clock;
pub mod config;
pub mod error;

use std::time::Duration;

use axum::{Router, http::StatusCode, routing::get};
use tower_http::{timeout::TimeoutLayer, trace::TraceLayer};
use utoipa::{OpenApi as _, openapi::OpenApi};
use utoipa_axum::router::OpenApiRouter;

const REQUEST_TIMEOUT: Duration = Duration::from_secs(10);

/// Takes the title and the version from `Cargo.toml`.
#[derive(utoipa::OpenApi)]
struct Document;

fn routes() -> OpenApiRouter {
    OpenApiRouter::with_openapi(Document::openapi()).nest("/api", clock::router())
}

/// Describes the routes, without starting anything.
///
/// ```
/// assert!(api::openapi().paths.paths.contains_key("/api/clock/{area}/{city}"));
/// ```
pub fn openapi() -> OpenApi {
    routes().into_openapi()
}

/// Builds the router that `main` serves and that tests call.
pub fn app() -> Router {
    let (router, _) = routes().split_for_parts();
    router
        .route("/health", get(|| async { "ok" }))
        // axum already limits request bodies to 2 MB.
        .layer(TimeoutLayer::with_status_code(
            StatusCode::REQUEST_TIMEOUT,
            REQUEST_TIMEOUT,
        ))
        .layer(TraceLayer::new_for_http())
}
````

### `src/config.rs`

```rust
//! Settings from the environment, read once at startup.

use std::env;

use anyhow::Context;

pub struct Config {
    pub port: u16,
}

impl Config {
    /// Fails at startup, instead of on the first request that needs the value.
    pub fn from_env() -> anyhow::Result<Self> {
        let port = env::var("PORT").unwrap_or_else(|_| "8080".to_owned());
        Ok(Self {
            port: port.parse().context("PORT must be a port number")?,
        })
    }
}
```

### `src/error.rs`

```rust
//! The error type that every handler returns.

use axum::{
    Json,
    http::StatusCode,
    response::{IntoResponse, Response},
};
use serde::Serialize;
use utoipa::ToSchema;

#[derive(Debug, thiserror::Error)]
pub enum ApiError {
    #[error("{0} was not found")]
    NotFound(&'static str),
    #[error("{0}")]
    Invalid(&'static str),
    #[error("internal error")]
    Internal(#[from] anyhow::Error),
}

#[derive(Serialize, ToSchema)]
pub struct ErrorBody {
    /// Stable identifier that a client can match on.
    pub code: &'static str,
    pub message: String,
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        let (status, code) = match &self {
            Self::NotFound(_) => (StatusCode::NOT_FOUND, "not_found"),
            Self::Invalid(_) => (StatusCode::UNPROCESSABLE_ENTITY, "invalid"),
            Self::Internal(error) => {
                // The cause goes to the log; the client only sees "internal error".
                tracing::error!(error = format!("{error:#}"), "request failed");
                (StatusCode::INTERNAL_SERVER_ERROR, "internal")
            }
        };
        let message = self.to_string();
        (status, Json(ErrorBody { code, message })).into_response()
    }
}
```

### `src/clock.rs`

```rust
//! Example feature. Each feature is one module with its own routes, types, and tests.

use axum::{Json, extract::Path};
use jiff::{Timestamp, tz::TimeZone};
use serde::Serialize;
use utoipa::ToSchema;
use utoipa_axum::{router::OpenApiRouter, routes};

use crate::error::{ApiError, ErrorBody};

pub fn router() -> OpenApiRouter {
    OpenApiRouter::new().routes(routes!(current_time))
}

#[derive(Serialize, ToSchema)]
pub struct CurrentTime {
    pub time_zone: String,
    // utoipa does not know jiff 1.x, so the schema is written by hand.
    #[schema(value_type = String, format = DateTime)]
    pub now: Timestamp,
    /// Offset from UTC, in seconds.
    pub offset_seconds: i32,
}

/// Current time in an IANA time zone.
#[utoipa::path(
    get,
    path = "/clock/{area}/{city}",
    params(("area" = String, Path), ("city" = String, Path)),
    responses(
        (status = 200, description = "The current time", body = CurrentTime),
        (status = 404, description = "Unknown time zone", body = ErrorBody),
    ),
)]
async fn current_time(
    Path((area, city)): Path<(String, String)>,
) -> Result<Json<CurrentTime>, ApiError> {
    let time_zone = format!("{area}/{city}");
    Ok(Json(time_in(time_zone, Timestamp::now())?))
}

fn time_in(time_zone: String, now: Timestamp) -> Result<CurrentTime, ApiError> {
    let zone = TimeZone::get(&time_zone).map_err(|_| ApiError::NotFound("time zone"))?;
    Ok(CurrentTime {
        time_zone,
        now,
        offset_seconds: zone.to_offset(now).seconds(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn uses_the_offset_of_the_zone() {
        let time = time_in("America/Sao_Paulo".to_owned(), Timestamp::UNIX_EPOCH).unwrap();
        assert_eq!(time.offset_seconds, -3 * 60 * 60);
    }
}
```

## Tests

### `tests/http.rs`

```rust
use axum::{
    body::Body,
    http::{Request, StatusCode},
};
use http_body_util::BodyExt;
use serde_json::Value;
use tower::ServiceExt;

async fn get(path: &str) -> (StatusCode, Vec<u8>) {
    let request = Request::get(path).body(Body::empty()).unwrap();
    let response = api::app().oneshot(request).await.unwrap();
    let status = response.status();
    let body = response.into_body().collect().await.unwrap().to_bytes();
    (status, body.to_vec())
}

#[tokio::test]
async fn health_is_ok() {
    assert_eq!(get("/health").await, (StatusCode::OK, b"ok".to_vec()));
}

#[tokio::test]
async fn returns_the_time_of_a_zone() {
    let (status, body) = get("/api/clock/America/Sao_Paulo").await;
    let body: Value = serde_json::from_slice(&body).unwrap();
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["time_zone"], "America/Sao_Paulo");
}

#[tokio::test]
async fn unknown_zone_is_a_json_404() {
    let (status, body) = get("/api/clock/Nowhere/Town").await;
    let body: Value = serde_json::from_slice(&body).unwrap();
    assert_eq!(status, StatusCode::NOT_FOUND);
    assert_eq!(body["code"], "not_found");
}
```

### `tests/openapi.rs`

```rust
//! Fails when `openapi.json` is stale. `just openapi` updates it.

use std::{env, fs};

const PATH: &str = "openapi.json";

#[test]
fn committed_document_is_current() {
    let current = api::openapi().to_pretty_json().unwrap() + "\n";
    if env::var_os("UPDATE_OPENAPI").is_some() {
        fs::write(PATH, &current).unwrap();
    }
    let committed = fs::read_to_string(PATH).unwrap_or_default();
    assert!(
        committed == current,
        "openapi.json is stale; run `just openapi`"
    );
}
```

## CI

### `.github/workflows/ci.yml`

```yaml
name: CI

on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

jobs:
  check:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - name: Install the pinned Rust version
        run: rustup toolchain install
      - uses: Swatinem/rust-cache@d1527c8f67ef9af357290475d4af4b0fab8f12e0 # v2.9.3
      - uses: taiki-e/install-action@f3a5dec8ce3745cc672898b7480dc5425573cb87 # v2.91.8
        with:
          tool: cargo-nextest@0.9.154,cargo-deny@0.22.3
      - run: cargo fmt --all --check
      - run: cargo clippy --workspace --all-targets --locked -- -D warnings
      - run: cargo nextest run --workspace --locked
      - run: cargo test --workspace --doc --locked
      - run: cargo deny check

  image:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - run: docker build --platform linux/amd64 --tag api .

  secret-scan:
    name: Secret scan
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - name: Checkout with the whole history
        uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          fetch-depth: 0
          persist-credentials: false

      - name: Reject secrets in the code and its history
        run: >-
          docker run --rm --network none --volume "$PWD:/repo:ro"
          ghcr.io/betterleaks/betterleaks:v2.0.3@sha256:71cbc4c4a4e5778ee99f178c0ddd1cfd5c7df2619c95b159fe3514e0dab27cf3
          git /repo --redact
```

## Image

The same image runs on your own server and on Cloudflare Containers.

### `Dockerfile`

```dockerfile
# syntax=docker/dockerfile:1
FROM rust:1-slim-trixie AS build
WORKDIR /src
# Installs the version pinned in rust-toolchain.toml.
COPY rust-toolchain.toml .
RUN rustup toolchain install
COPY . .
RUN --mount=type=cache,target=/usr/local/cargo/registry \
    --mount=type=cache,target=/src/target \
    cargo build --release --locked && cp target/release/api /api

# Has CA certificates and time zones, but no shell. Runs as a non-root user.
FROM gcr.io/distroless/cc-debian13:nonroot
COPY --from=build /api /api
EXPOSE 8080
ENTRYPOINT ["/api"]
```

### `.dockerignore`

```text
*.env
.git
.wrangler
target
```

## Your own server

The default. Follow [Your own server](../targets/own-server.md): it has the steps for the tunnel, and what
you have to keep up to date.

### `compose.yaml`

```yaml
# Names the containers and the volumes. Each project on a server needs its own.
name: my-app

services:
  # No port is open: only the tunnel reaches the API, at http://api:8080.
  api:
    build: .
    restart: unless-stopped
    # Longer than the longest request, or a deploy cuts it.
    stop_grace_period: 30s
    environment:
      RUST_LOG: info
    read_only: true
    tmpfs: /tmp
    cap_drop: [ALL]
    security_opt: ["no-new-privileges:true"]
    logging:
      options: { max-size: 10m, max-file: "5" }

  tunnel:
    image: cloudflare/cloudflared:2026.12.2@sha256:1984c699f48667554b8249e4f4953bf3d217ec20a9f6974a3770fb79712087e4
    command: tunnel --no-autoupdate run
    restart: unless-stopped
    # TUNNEL_TOKEN=<token>. Keep it out of the repository.
    env_file: tunnel.env
    read_only: true
    cap_drop: [ALL]
    security_opt: ["no-new-privileges:true"]
    logging:
      options: { max-size: 10m, max-file: "5" }
```

## Cloudflare Containers

The next step, when nobody can operate a server. Read
[Cloudflare Containers](../targets/cloudflare-containers.md) first: it has the limits, the cost, and the
beta status of the scheduling policy used here. Skip these two files when the API runs on your own server.

Deploy with `npx wrangler@4.173.1 deploy`. It needs Docker, Node.js 22.19 or
later, and the Workers Paid plan.

### `wrangler.jsonc`

```jsonc
{
  "name": "api",
  "main": "worker/index.ts",
  "compatibility_date": "2026-12-06",
  "observability": { "enabled": true },
  "containers": [
    {
      "class_name": "Api",
      "scheduling_policy": "durable_object",
      "images": { "base": { "dockerfile": "./Dockerfile" } },
    },
  ],
  "durable_objects": {
    "bindings": [{ "name": "API", "class_name": "Api" }],
  },
  "exports": {
    "Api": { "type": "durable-object", "storage": "sqlite" },
  },
}
```

### `worker/index.ts`

```ts
// Receives every request and forwards it to a container that runs the Rust API.
import { DurableObject } from "cloudflare:workers";

interface Env {
  API: DurableObjectNamespace<Api>;
}

const PORT = 8080;
// Containers do not scale on their own. Each name is one instance.
const INSTANCES = 2;
const IDLE_TIMEOUT_MS = 10 * 60 * 1000;

export class Api extends DurableObject<Env> {
  private ready: Promise<void> | undefined;

  async fetch(request: Request): Promise<Response> {
    // Concurrent requests share one startup. A failed one can be tried again.
    this.ready ??= this.start().finally(() => {
      this.ready = undefined;
    });
    await this.ready;

    const url = new URL(request.url);
    url.protocol = "http:";
    return this.ctx
      .container!.getTcpPort(PORT)
      .fetch(new Request(url, request));
  }

  private async start(): Promise<void> {
    const container = this.ctx.container!;
    if (!container.running) {
      container.start({
        image: container.images.base,
        instance: "lite",
        env: { PORT: String(PORT) },
        // Set to true when the API calls a database or another service.
        enableInternet: false,
      });
    }
    await container.setInactivityTimeout(IDLE_TIMEOUT_MS);

    for (let attempt = 0; attempt < 50; attempt++) {
      try {
        const response = await container
          .getTcpPort(PORT)
          .fetch("http://container/health", {
            signal: AbortSignal.timeout(1000),
          });
        await response.body?.cancel();
        if (response.ok) return;
      } catch {
        // The process is not listening yet.
      }
      await scheduler.wait(200);
    }
    throw new Error("The API did not become ready");
  }
}

export default {
  fetch(request, env) {
    const instance = Math.floor(Math.random() * INSTANCES);
    return env.API.getByName(`api-${instance}`).fetch(request);
  },
} satisfies ExportedHandler<Env>;
```
