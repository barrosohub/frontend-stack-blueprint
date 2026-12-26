---
title: "ADR-050: Go as the Second Backend Language"
version: "4.6.0"
updated: "2026-12-26"
tier: 3
---

# ADR-050: Go as the Second Backend Language

- **Status:** Accepted (`2026-12-26`)
- **Changes:** [ADR-044](0018-choose-a-stack.md), which went from Rust straight to Python
- **Related:** [Why Go second](../../rationale/why-go-second.md), [Go](../../stack/go.md)

## Context

ADR-044 put Rust first for a new backend and Python where its ecosystem is needed. That left no answer for
work whose official tools are in Go, such as a Kubernetes operator, or for a team that knows Go and not
Rust. An agent could propose a rewrite in Rust that nobody needs.

## Decision

1. **The order for a new backend is Rust, Go, Python.**
2. **Rust stays the answer when nobody gives a reason.** An agent proposes Go only for a reason that it
   names: the official tools are in Go, a required SDK exists in Go and not in Rust, or the team that will
   maintain the project knows Go and not Rust. "It compiles faster" is true, but is not enough alone.
3. **An existing Go project stays in Go,** with the framework that it has.
4. **The stack:** the standard library first, then Huma for validation and OpenAPI, pgx with sqlc and goose
   for Postgres, and golangci-lint, the race detector, and govulncheck as checks.
5. **Two profiles:** `go` and `go-api`. The checker reads `go.mod` and `go.work` without Go installed.
6. **Not on Workers.** Go runs there only as WebAssembly. The free host is your own server.

## Evidence

A project built from the [API template](../../templates/go-api.md) and the
[Postgres template](../../templates/go-postgres.md), on 2026-12-26, on Arm:

| Question                                               | Result                                                                                                   |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| Do instances that start together collide?              | No. Five started at once, and the migration ran once. goose needs a session locker for that              |
| Is the key exchange with Postgres post-quantum?        | Yes, without a setting. A server that accepts only `X25519MLKEM768` answered, also with the image        |
| Does the React app read the contract of a Go API?      | Yes. The web half of the [React template](../../templates/react-rust.md) passed its type check unchanged |
| Does an unexpected error reach the client?             | **Yes, by default.** Huma sends its text. The template hides it, and a test proves it                    |
| Are the times in an answer the same on every computer? | **Not by default.** pgx uses the local time zone. The template reads them as UTC                         |
| How big is it?                                         | A 22.5 MB image, and about 12 MB of memory when idle                                                     |

## Alternatives

- **Python second:** rejected. The reason to choose Python is its ecosystem, and this work does not need it.
- **Only a sentence that allows Go, without profiles:** rejected. An agent would have no rules to follow, and
  the checker nothing to check.
- **Gin, Echo, or Fiber as the default:** rejected. Since Go 1.22, `net/http` matches methods and path
  parameters. Fiber does not use `net/http`, so the middleware of the ecosystem does not fit it.
- **GORM:** rejected as a default. sqlc checks the SQL before the program runs, and the reader sees the SQL.
- **Requiring Huma in the profile:** rejected. A small service with `net/http` alone is good Go.

## Consequences

- One more language to maintain: versions, templates, and a CI job.
- **Not covered yet:** login, background jobs, SQLite, vector search, an MCP server, and a check of licenses.
  The [Go page](../../stack/go.md#not-covered-yet) says what to do for each.
- Python moves to `4.7.0`, and AI agents to `4.8.0`.

## Versioning

**MINOR (`4.6.0`).** New projects get one more option. No existing project has to change.
