---
title: "Why Go Second for the Backend"
updated: "2026-12-26"
tier: 3
---

# Why Go Second for the Backend

## Decision

[Rust comes first](why-rust-first.md). Use Go for a new backend when you can name one of the reasons below
([ADR-050](../docs/adr/0024-go-second-backend-language.md)).

## When Go is the better choice

| Situation                                                               | Choice                                  |
| ----------------------------------------------------------------------- | --------------------------------------- |
| New API, worker, command-line tool, or MCP server, with no other reason | Rust                                    |
| Kubernetes operator, or Terraform provider                              | **Go:** their official tools are in Go  |
| A required official SDK exists in Go, and not in Rust                   | **Go**                                  |
| The team that will maintain it knows Go, and not Rust                   | **Go,** with the reason recorded        |
| The project already has a server in Go                                  | **Go:** keep it, with its framework     |
| Machine learning, or a library that exists only in Python               | Python, which is not supported here yet |
| A free host on Cloudflare Workers is a requirement                      | Rust or TypeScript                      |

## Reasons

1. **It also costs little to keep running.** An API from our template, with Postgres, uses about 12 MB of
   memory when idle, in an image of 22.5 MB (Arm, 2026-12-26). It has a garbage collector, so memory grows
   with the traffic.
2. **It is quick to learn and to build.** The language is small, and a change compiles in seconds.
3. **The standard library does most of the work:** routes, TLS with the
   [post-quantum key exchange](../stack/security.md#post-quantum-key-exchange), structured logs, and
   protection against requests from other sites.

## Why not first

- **The compiler checks less.** A forgotten error, a `nil` pointer, or a data race compiles. The linter and
  the race detector find some of them, and only in code that the tests run.
- **It does not run natively on Cloudflare Workers,** so it has one free host less than Rust.
- **Our Rust stack covers more:** login, jobs, SQLite, vector search, and MCP servers have tested templates.
  [Go has none of them yet](../stack/go.md#not-covered-yet).

We have not published a benchmark that compares the languages. When a decision depends on speed, measure your
own service.
