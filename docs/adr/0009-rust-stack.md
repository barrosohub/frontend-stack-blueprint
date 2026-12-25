---
title: "ADR-035: Rust Stack (v4.2.0)"
version: "4.2.0"
updated: "2026-12-25"
tier: 3
---

# ADR-035: Rust Stack

- **Status:** Accepted (`2026-12-25`)
- **Supersedes / Updates:** Adds a second stack profile to
  [ADR-032](0006-stack-blueprint-rename-and-neutral-core.md). Nothing in the frontend
  stack changes.

## Context

The blueprint covered only the frontend. Agents that built a Rust backend chose crates,
versions, and checks on their own, and the conformance checker could not read a Cargo
project. Rust also breaks a rule that the frontend follows: most of its web ecosystem is
below 1.0, including axum, sqlx, and tracing.

## Decision

1. **Scope.** The `rust` stack profile covers APIs, command-line tools, MCP servers, and
   libraries. `rust-api` adds the requirements of an HTTP API. Other backend languages
   may follow as their own stack profiles.
2. **HTTP.** axum is the default. actix-web is a supported alternative, and Loco is
   optional. Topcoat and Laravel for Rust stay under evaluation.
3. **Base.** tokio, serde, tracing, `thiserror` in libraries and domain code, and
   `anyhow` in binaries.
4. **Data.** sqlx with Postgres or SQLite; SeaORM is the alternative.
5. **Dates.** jiff. chrono is banned, because it is unmaintained (RUSTSEC-2026-0543). An
   existing project records an expiring waiver.
6. **Contract with a frontend.** utoipa generates an OpenAPI file that is committed and
   checked in CI.
7. **Login.** Sessions in `HttpOnly` cookies with axum-login and tower-sessions, and
   openidconnect for external providers. No token is stored in the browser.
8. **Checks.** rustfmt, clippy without warnings, cargo-nextest, documentation tests, and
   cargo-deny. `unsafe` is forbidden, and `rust-toolchain.toml` pins an exact version.
9. **Accepted pre-1.0.** A crate below 1.0 may be a default when `stack.yaml` records the
   reason in `pre_1_0` and its range stays inside one minor. `pnpm check` enforces both.
   Review the reason in every upgrade.
10. **Hosting.** Cloudflare Containers is the default, Workers suits small APIs, and an
    own server is approved without a waiver. The template uses the `durable_object`
    scheduling policy, a public beta, because Cloudflare deprecated the `default` one.
    The image does not depend on Cloudflare, so an own server is the way out.
11. **Structure.** Modules by feature in one crate. A workspace starts with the second
    binary or with shared code.

## Checker

- The checker parses `Cargo.toml`, `Cargo.lock`, and `rust-toolchain.toml` in Node.js, so
  a check does not need Rust installed. It resolves workspace inheritance and reads every
  member crate.
- `Cargo.lock` decides the version, because `axum = "0.8"` in a manifest does not say
  which release is used.
- Crate ranges come from `stack.yaml`, not from the profile, so they exist only once.
- A Rust project has no `scripts` field. The five checks count as evidence when a CI
  workflow, a task runner file, or a script in `scripts/` runs them. `--run` executes them.
- Only direct dependencies are checked. Loco and openidconnect still bring chrono
  indirectly; cargo-deny covers the whole tree.

## Guide and templates

- `agents/rust.md` is generated like the frontend guide, from the `rust` rules in
  `agent-contract.json` and the versions in `stack.yaml`.
- `templates/rust-api.md` and `templates/rust-postgres.md` hold whole files. CI writes them
  to a project, runs the checker with `--run`, starts the image, and tests against Postgres.

## Versioning

**MINOR (`4.2.0`).** The profiles are new and optional. No project that conforms to
`4.1.0` stops conforming.

## Consequences

- `tauri-app` keeps its own requirements and does not extend `rust`. Extending it would
  add requirements to existing projects, which needs a MAJOR version.
- The checker has one more dependency, `smol-toml`.
