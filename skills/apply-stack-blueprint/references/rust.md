<!-- Generated from stack.yaml, agent-contract.json, and profiles/. Do not edit; run pnpm generate:agents. -->

# Stack Blueprint: Rust Guide

> Rules for projects that use the Stack Blueprint `4.5.1` (2026-12-26).
> The project's own instructions and the user's requests come first. When they
> conflict with this guide, follow them and say so.

## Before you change anything

- Inspect the consuming repository before proposing dependencies or file changes.
- Prefer the official CLI when the official docs recommend one. Before you run it, or make any non-trivial write, do an Impact Preflight: list the files it will change, the overwrite risk, and configuration conflicts. If the impact is not trivial, ask first.
- Activate only profiles and capabilities supported by explicit project evidence.
- Run the applicable project checks and the conformance checker after changes.
- Install only validated major lines and use maintained runtime releases; do not treat an unbounded latest release as compatible by default.
- When a change touches login, permissions, file uploads, secrets, payments, or personal data, review the diff for security before you finish: who can reach the code, which input they control, and which check stops them. Report the result. Use the `security-audit` skill when it is installed.
- When two goals conflict, the first one wins: safe, a complete stack at zero, the least cost and resources for the work, fast enough and measured, fewer parts, easy to leave, honest about numbers. The reasons are in https://github.com/barrosohub/stack-blueprint/blob/main/MANIFESTO.md.
- Start from the lowest total cost: no new component, then a permanent free tier, then a low fixed price. When you propose something new, name its free option, the limit that ends it, and the next price. For a new stack, show a table with each part, its cost today, its limit, its next price, and the total. Choose a paid option when it delivers more for the resources it uses. Cost never justifies data loss, a security gap, or an unmaintained dependency, and is not a reason by itself to migrate an existing project.

## Required

- Pin an exact Rust version in `rust-toolchain.toml`, use edition 2024 in every crate, commit `Cargo.lock`, and build with `--locked`.
- Forbid `unsafe` in the `[lints]` table of every crate. A crate that cannot avoid it needs a recorded exception.
- Make CI run `cargo fmt --check`, clippy with `-D warnings`, cargo-nextest, the documentation tests, and cargo-deny.
- Test each feature through its public interface. For an API, send requests to the router and check the status and the body.
- Organize code in modules by feature. Put a second program in `src/bin`, keep one crate until a second crate needs a workspace, and keep `main.rs` to startup and shutdown.
- Return errors instead of panicking: no `unwrap`, `expect`, or `panic!` in code that handles a request. Use `thiserror` for errors that callers match on and `anyhow` for context.
- Answer with a stable error code and a safe message. Log the cause, and never send it to the client.
- Read configuration once at startup and stop when it is invalid. Deserialize input into types, validate it, and never build SQL by joining strings.
- Give every incoming request and every outgoing call a timeout, limit body sizes, and finish open requests on `SIGTERM`.
- Do not block the async runtime: use `spawn_blocking` for slow synchronous work, and do not hold a standard-library lock across an `.await`.
- Keep login sessions in `HttpOnly`, `Secure`, `SameSite` cookies. Never give the browser a token that it must store.
- Ask before you add a crate that is not in this guide. Accept one below 1.0 only with a recorded reason and a range inside one minor.

## Defaults

Use these in a new project. In an existing project, keep a different choice that
works and suggest recording it as a decision, instead of migrating without being asked.

- HTTP: axum with tower-http. actix-web is a supported alternative, and Loco suits a full-stack application.
- Relational data: sqlx with Postgres or SQLite and compile-time checked queries. SeaORM is the alternative when the team wants an ORM.
- Dates: jiff, with `jiff-sqlx` in queries.
- API contract: generate OpenAPI from the code with utoipa, commit the file, and make CI fail when it is stale.
- With a React app in the same repository: `apps/web` and `apps/api`, one origin with the API under `/api`, and one `blueprint.config.json` for each app. Orval turns the committed `openapi.json` into the schemas of the web app.
- Login: axum-login with tower-sessions, and openidconnect for an external provider. Only when the project has users.
- TLS: rustls with `aws-lc-rs`, which offers the post-quantum key exchange. `ring` does not. In sqlx, the feature `tls-rustls` means `ring`.
- Logs: `tracing`, as JSON in production, without secrets or personal data.
- Hosting: your own server, with Docker Compose and Cloudflare Tunnel. When nobody can update it and make the backups, use Cloudflare Containers, which needs a paid plan. Workers is for a small API whose crates compile to WebAssembly.

## Never

- Do not install the full catalog by default.
- Do not place secrets in the repository, a container image, a log, a generated report, or an environment variable that the client can read.
- Do not install a third-party agent skill before you scan it and read its instructions and scripts; `stack/security.md` has the command. Install a fixed commit or tag.
- Do not infer optional profiles from preference alone.
- Do not publish production source maps by default; upload them privately and remove them from public artifacts when observability requires them.
- Do not add a banned technology: chrono.

## Technologies

Install a row only when the project needs it. "Tested" is the version the blueprint
was verified with, not necessarily the newest one.

| Technology                | Range               | Tested  | When                                                     | Install                                                                                                |
| ------------------------- | ------------------- | ------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Rust                      | `>=1.94.0 <2.0.0`   | 1.101.0 | Always                                                   |                                                                                                        |
| axum                      | `>=0.8.0 <0.9.0`    | 0.8.9   | HTTP framework                                           | `axum@0.8`                                                                                             |
| actix-web                 | `>=4.18.2 <5.0.0`   | 4.25.0  | HTTP framework (alternative)                             | `actix-web@4`                                                                                          |
| loco-rs                   | `>=1.4.0 <2.0.0`    | 1.4.0   | Full-stack framework on axum (optional)                  | `loco-rs@1`                                                                                            |
| rmcp                      | `>=3.17.0 <4.0.0`   | 3.17.0  | Official SDK for MCP servers (optional)                  | `rmcp@3 --no-default-features --features server,macros,transport-io`                                   |
| schemars                  | `>=1.0.0 <2.0.0`    | 1.2.3   | JSON Schema of the arguments of an MCP tool (optional)   | `schemars@1`                                                                                           |
| apalis                    | `>=1.5.0 <2.0.0`    | 1.5.0   | Background jobs (optional)                               | `apalis@1 --no-default-features`                                                                       |
| apalis-postgres           | `>=1.3.0 <2.0.0`    | 1.3.0   | Keeps the jobs of apalis in Postgres (optional)          | `apalis-postgres@1 --no-default-features --features migrate,tokio`                                     |
| apalis-sqlite             | `>=1.4.0 <2.0.0`    | 1.4.0   | Keeps the jobs of apalis in SQLite (optional)            | `apalis-sqlite@1 --no-default-features --features json,migrate,tokio`                                  |
| pgvector                  | `>=0.4.2 <0.5.0`    | 0.4.2   | Vectors in sqlx queries (optional)                       | `pgvector@0.4 --features halfvec,sqlx`                                                                 |
| reqwest                   | `>=0.13.5 <0.14.0`  | 0.13.5  | HTTP client (optional)                                   | `reqwest@0.13 --features json`                                                                         |
| tower-http                | `>=0.7.0 <0.8.0`    | 0.7.1   | HTTP middleware for axum: timeouts, body limits, tracing | `tower-http@0.7 --features limit,timeout,trace`                                                        |
| tokio                     | `>=1.54.1 <2.0.0`   | 1.55.0  | Async runtime                                            | `tokio@1 --features macros,net,rt-multi-thread,signal`                                                 |
| serde                     | `>=1.0.0 <2.0.0`    | 1.0.230 | Serialization                                            | `serde@1 --features derive`                                                                            |
| serde_json                | `>=1.0.157 <2.0.0`  | 1.0.157 | JSON                                                     | `serde_json@1`                                                                                         |
| thiserror                 | `>=2.0.0 <3.0.0`    | 2.0.24  | Error types in libraries and domain code                 | `thiserror@2`                                                                                          |
| anyhow                    | `>=1.0.103 <2.0.0`  | 1.0.105 | Error context in binaries                                | `anyhow@1`                                                                                             |
| tracing                   | `>=0.1.40 <0.2.0`   | 0.1.45  | Structured logs and spans                                | `tracing@0.1`                                                                                          |
| tracing-subscriber        | `>=0.3.20 <0.4.0`   | 0.3.24  | Log output and filters                                   | `tracing-subscriber@0.3 --features env-filter,json`                                                    |
| sqlx                      | `>=0.9.0 <0.10.0`   | 0.9.1   | SQL with compile-time checks, for Postgres or SQLite     | `sqlx@0.9 --no-default-features --features macros,migrate,postgres,runtime-tokio,tls-rustls-aws-lc-rs` |
| sea-orm                   | `>=2.0.0 <3.0.0`    | 2.0.4   | ORM (alternative)                                        | `sea-orm@2 --no-default-features --features macros,runtime-tokio,sqlx-postgres,with-json,with-uuid`    |
| jiff                      | `>=1.0.0 <2.0.0`    | 1.1.1   | Dates and time zones                                     | `jiff@1`                                                                                               |
| jiff-sqlx                 | `>=1.0.0 <2.0.0`    | 1.0.0   | jiff types in sqlx queries                               | `jiff-sqlx@1 --features postgres`                                                                      |
| utoipa                    | `>=6.0.0 <7.0.0`    | 6.0.0   | OpenAPI generated from the code                          | `utoipa@6`                                                                                             |
| utoipa-axum               | `>=0.3.0 <0.4.0`    | 0.3.0   | utoipa routes for axum                                   | `utoipa-axum@0.3`                                                                                      |
| axum-login                | `>=0.19.0 <0.20.0`  | 0.19.0  | Login and authorization on sessions                      | `axum-login@0.19`                                                                                      |
| tower-sessions            | `>=0.15.0 <0.16.0`  | 0.15.0  | Cookie sessions                                          | `tower-sessions@0.15`                                                                                  |
| tower-sessions-sqlx-store | `>=0.16.0 <0.17.0`  | 0.16.0  | Sessions stored through sqlx                             | `tower-sessions-sqlx-store@0.16 --features postgres`                                                   |
| openidconnect             | `>=4.0.0 <5.0.0`    | 4.1.0   | Login with an external provider                          | `openidconnect@4 --no-default-features`                                                                |
| tower                     | `>=0.5.0 <0.6.0`    | 0.5.3   | Calls the axum router from tests                         | `tower@0.5 --dev --features util`                                                                      |
| http-body-util            | `>=0.1.0 <0.2.0`    | 0.1.5   | Reads response bodies in tests                           | `http-body-util@0.1 --dev`                                                                             |
| cargo-nextest             | `>=0.9.150 <0.10.0` | 0.9.154 | Test runner; doctests still need cargo test --doc        | `cargo-nextest@0.9 --locked`                                                                           |
| cargo-deny                | `>=0.22.0 <0.23.0`  | 0.22.3  | Advisories, licenses, banned crates, and sources         | `cargo-deny@0.22 --locked`                                                                             |
| sqlx-cli                  | `>=0.9.0 <0.10.0`   | 0.9.1   | Migrations, and query data for builds without a database | `sqlx-cli@0.9 --locked`                                                                                |

Add a crate with `cargo add` and a tool with `cargo install`. Crates marked
"alternative" or "optional" replace a default; do not add them next to it.

- Reasons and examples: https://github.com/barrosohub/stack-blueprint/blob/main/stack/rust.md
- A complete API to start from: https://github.com/barrosohub/stack-blueprint/blob/main/templates/rust-api.md
- Hosting and its limits: https://github.com/barrosohub/stack-blueprint/blob/main/targets/own-server.md

## Profiles

- The core profile applies to every consuming project and holds only language-neutral rules.
- Every project that the blueprint supports resolves to at least one stack profile: `frontend` (TypeScript, React, Vite, Vitest) or `rust`. Every UI profile already extends `frontend`, and `rust-api` extends `rust`; select a stack profile directly only when no such profile applies. If a project uses neither stack, select no profile and follow its own instructions.
- When a new project names no language, use React with TypeScript for a web UI, and Rust for a backend, worker, command-line tool, or MCP server. TypeScript also fits the thin layer on Cloudflare Workers that serves the site, forwards `/api`, or consumes a queue. Python fits work that depends on its ecosystem, such as machine learning, but the blueprint does not support it yet: say so. Keep the stack of an existing project, including Angular, Vue, or a server in another language, and do not propose a rewrite for preference alone.
- Add a queue only when the work cannot finish inside the request. On Cloudflare use Queues for one short step and Workflows for several steps or a wait; with Postgres on a server that is always on, use apalis in Rust, which also works with SQLite, or pg-boss in an existing TypeScript server. Do not add a broker without a real case, and keep a queue that the project already has. Write each job so that it can run twice, limit its attempts and its time, send an identifier instead of the data, and alert on jobs that failed for the last time.
- Add a database only when data must live longer than the process, and keep the one that the project has. For a new one: SQLite for an API on one server with a disk that stays, D1 for code in a Cloudflare Worker, and Postgres for several servers, containers without a disk, or an extension. Use DuckDB only for analysis. Keep a small graph in tables with recursive queries.
- Do not add vector search only because the project calls a language model: first try sending the texts in the prompt, or the text search of the database. When search by meaning is needed, use pgvector in the Postgres that the project has, the exact search in SQLite (https://github.com/barrosohub/stack-blueprint/blob/main/templates/rust-sqlite-vector-search.md), or Vectorize in code that runs only in Workers. Propose Qdrant only after a measured search with filters misses its target. LanceDB and Milvus are still in test, so do not propose them: when a collection does not fit on one server, say that no choice is supported yet, and ask. Filter by customer inside the query, start without a vector index, and treat what the search finds as untrusted input.
- Browser, networked, production, component-platform, Cloudflare Worker, Electron, Tauri, PWA, design-system, and Rust API profiles are capability-gated.
- Create or enforce root DESIGN.md only when the product has explicit visual intent or source tokens.
- Record temporary exceptions as waivers with an owner, reason, and expiry date, and permanent choices as decisions with an owner, reason, and date. Banned packages accept only waivers.

| Profile              | Use it when                                                                                                                               |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `core`               | Every consuming project.                                                                                                                  |
| `production-service` | The project is deployed for real users or business operations.                                                                            |
| `rust-api`           | A Rust project serves an HTTP API.                                                                                                        |
| `rust`               | The project builds a Rust API, command-line tool, MCP server, or library. The Rust backend of a Tauri app belongs to `tauri-app` instead. |

## Check the project

```sh
npx --yes --allow-git=root github:barrosohub/stack-blueprint#v4.5.1 check --project <path>
```

The checker needs Node.js, but not Rust. Add `--run` to also execute formatting,
clippy, the tests, and cargo-deny. Without it, the score only shows that files, versions,
and commands exist.
