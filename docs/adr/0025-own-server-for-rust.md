---
title: "ADR-051: Your Own Server Is the Default Host for Rust"
version: "4.6.0"
updated: "2026-12-26"
tier: 3
---

# ADR-051: Your Own Server Is the Default Host for Rust

- **Status:** Accepted (`2026-12-26`)
- **Changes:** [ADR-043](0017-lowest-total-cost.md), which kept Cloudflare Containers as the default host
  for Rust. The rest of ADR-043 and all of [ADR-044](0018-choose-a-stack.md) stay valid.
- **Related:** [Your own server](../../targets/own-server.md),
  [Cloudflare Containers](../../targets/cloudflare-containers.md), [ADR-050](0024-manifesto.md)

## Context

The default host for a Rust API was Cloudflare Containers. It needs a paid plan, so a stack with a Rust
API could not start at zero. It also loses its files when it stops, so SQLite, our first choice for one
server, does not work there.

## Decision

1. **A Rust API runs on your own server by default,** published through Cloudflare Tunnel.
2. **Cloudflare Containers is the next step.** Move when the time you spend on the server costs more than
   the plan, or when nobody can operate a server.
3. **Workers stays an option** for a small API whose crates compile to WebAssembly.

The owner of the project confirmed this on `2026-12-26`, after the question "does your own server with
Cloudflare Tunnel become the default for Rust, in place of Containers?".

## The price of this choice

Containers costs money and little time. Your own server costs time:

| Work             | Your own server     | Containers                     |
| ---------------- | ------------------- | ------------------------------ |
| System updates   | You                 | Cloudflare                     |
| Backups          | You                 | The database is somewhere else |
| Alerts           | You                 | You                            |
| A broken machine | You create it again | Cloudflare starts another      |

A team that cannot do this work should start with Containers and record that reason.

## Alternatives

- **Keep Containers:** less work, but the stack does not start at zero, and SQLite needs another home.
- **Workers with WebAssembly:** free, but without tokio and sqlx it is a different stack.

## Consequences

- An existing project on Containers changes nothing.
- The Rust template has a `compose.yaml`. CI starts the API with it, but not the tunnel, which needs an
  account.

## Versioning

**MINOR.** Your own server was already approved without an exception, and Containers stays approved.
