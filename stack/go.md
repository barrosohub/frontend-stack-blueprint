---
title: "Backend and Tools in Go"
version: "4.6.0"
updated: "2026-12-26"
tier: 1
---

# Backend and Tools in Go

> For Go APIs, command-line tools, and infrastructure software. Go is the second choice for a new backend,
> after [Rust](rust.md): read [when to use it](../rationale/why-go-second.md). The rules and the version table
> are in the [Go guide](../agents/go.md). The decision is
> [ADR-050](../docs/adr/0024-go-second-backend-language.md).

Start from the [Go API template](../templates/go-api.md), and add [Postgres](../templates/go-postgres.md) when
you need it. A tool uses the same `.golangci.yml`, `justfile`, and checks, without Huma.

## Choices

| Need            | Default         | Why                                                                                 | Alternative                              |
| --------------- | --------------- | ----------------------------------------------------------------------------------- | ---------------------------------------- |
| HTTP            | `net/http`      | It matches methods and path parameters since Go 1.22, and all middleware fits it    | chi, Gin, or Echo in an existing project |
| API contract    | Huma            | One type validates the request and writes the OpenAPI file, so they cannot disagree |                                          |
| Relational data | pgx, sqlc       | You write SQL. sqlc checks it against the migrations and writes the Go code         | The library that an existing project has |
| Migrations      | goose           | The API applies them at startup, with a lock                                        |                                          |
| Logs            | `log/slog`      | It is in the standard library, and writes JSON                                      |                                          |
| Lint and format | golangci-lint   | One tool runs the linters, and also rejects code that is not formatted              |                                          |
| Tests           | `go test -race` | The race detector finds two goroutines that use the same data                       |                                          |
| Vulnerabilities | govulncheck     | It reports only a vulnerable function that your code calls                          |                                          |

## The version in `go.mod`

`go 1.27.5` is the **lowest** version that may build the project, not an exact one. A newer Go on your computer
builds it too. CI and the `Dockerfile` in the template use exactly that version.

Go fixes security problems only in its two newest minors. The checker accepts 1.26.12 or later today. Update when
a new minor comes out, twice a year.

## Structure

```text
cmd/api/main.go     startup, shutdown, and nothing else
internal/
  app/              builds the handler; tests call it
  config/           environment, read once
  clock/            a feature: routes, types, logic, and tests
  db/               pool, migrations, and the code that sqlc writes
```

- A feature is one package. Other modules cannot import what is in `internal/`.
- A second program, such as a worker, goes in `cmd/worker`.
- With a React app in the same repository, the module lives in `apps/api`.

## Errors

A handler returns `huma.Error404NotFound("…")` for a failure that the client can understand, and
`fmt.Errorf("insert note: %w", err)` for everything else.

**Huma sends the text of an unexpected error to the client.** It can show a query or the name of a server.
`internal/app/errors.go` in the template replaces that: the log gets the cause, and the client gets
"internal error".

## Time limits and goroutines

- `http.Server` and `http.Client` wait forever by default. Set the limits on both. Huma already limits the
  body of a request to 1 MiB.
- Pass the `context.Context` of the request to every call. Then a query stops when the client leaves.
- Start a goroutine only when you know what stops it and who reads its error.

## TLS

Go offers the [post-quantum key exchange](security.md#post-quantum-key-exchange) by default, as a client and as a
server. Two settings remove it: a value in `CurvePreferences`, and `tlsmlkem=0` in `GODEBUG` or in `go.mod`.

## With a React app

Follow [React and Rust in one repository](../templates/react-rust.md), with the Go API in `apps/api`. The web app
needs no change. The [Go API template](../templates/go-api.md#with-a-react-app) has the two files that differ.
CI builds the web app against the contract of the Go API.

## Not covered yet

We have no tested template for these in Go. Say so before you write one from memory.

| Need            | What to do today                                                                                                                      |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Login           | Keep the session in an `HttpOnly` cookie, and never write a login protocol yourself. Ask which provider the project uses              |
| Background jobs | On Cloudflare, use [Queues](messaging.md) with a small Worker that calls the API. For jobs in Postgres, ask: River is still below 1.0 |
| SQLite          | Prefer [Rust](../templates/rust-sqlite.md), or ask                                                                                    |
| Vector search   | The SQL and the rules of [Vector Search](vector-search.md) apply; the client is not tested                                            |
| MCP server      | Prefer [Rust](../templates/rust-mcp.md). Go has an official SDK that is above 1.0                                                     |
| Licenses        | No check. In Rust, cargo-deny does it. Look at the license before you add a module                                                    |

## Hosting

Your own server is free. Publish it through [Cloudflare Tunnel](../guides/cost.md#a-free-host-for-a-backend). Cloudflare
Containers starts the same image and needs a paid plan. Do not use Workers for Go.
