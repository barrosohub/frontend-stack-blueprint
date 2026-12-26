---
title: "ADR-047: Post-Quantum Key Exchange"
version: "4.4.1"
updated: "2026-12-25"
tier: 3
---

# ADR-047: Post-Quantum Key Exchange

- **Status:** Accepted (`2026-12-25`)
- **Related:** [Security](../../stack/security.md#post-quantum-key-exchange), [ADR-035](0009-rust-stack.md),
  [ADR-046](0020-queues-and-background-jobs.md)

## Context

- Encrypted traffic that is recorded today can be opened later, when quantum computers are able to break
  the classical key exchange. The hybrid group `X25519MLKEM768` protects against that, and browsers,
  Cloudflare, Neon, Node.js, and OpenSSL 3.5 already have it.
- Our Rust templates did not use it. The sqlx feature `tls-rustls` means the `ring` provider, which has no
  post-quantum algorithm. The default HTTP client of openidconnect has the same problem.
- rustls [deprecated its `ring` provider](https://github.com/rustls/rustls/releases/tag/v%2F0.23.48) on
  2026-12-03 for this reason.

## Decision

1. **New projects offer the hybrid key exchange,** on public endpoints and on outgoing connections, and keep
   the classical one as a second option.
2. **Rust uses rustls with `aws-lc-rs`.** The template's `deny.toml` rejects `ring`.
3. **Certificates and signed tokens stay classical for now.** We watch them in
   [Under Evaluation](../../backlog/under-evaluation.md).

## What we saw

A Postgres 18 that accepts only `X25519MLKEM768`, on 2026-12-25:

| Client                                           | Result    |
| ------------------------------------------------ | --------- |
| sqlx `0.9.1` with `tls-rustls`, the old template | Refused   |
| sqlx `0.9.1` with `tls-rustls-aws-lc-rs`         | Connected |
| `pg` on Node.js `22.24.0` and `24.24.0`          | Connected |

Changing only sqlx was not enough: the worker of the jobs template was still refused. apalis-postgres turned
`tls-rustls` on again through its feature `tokio-comp`, and sqlx prefers `ring` when both are on. CI now starts
that worker against a server that accepts only the hybrid group.

The template's `Dockerfile` compiled `aws-lc-rs` on an Arm computer, without an extra package, and the
container connected to the same Postgres. CI compiles it in the `linux/amd64` image.

## Consequences

- `aws-lc-rs` needs a C compiler in the build. The image `rust:1-slim-trixie` of the template has one.
- A crate that only works with `ring` fails `cargo deny check`. The official Qdrant client `1.21.0`
  and Loco `1.4.0` are two.
  A project that needs such a crate removes the ban and writes down which connections lose the protection.
- Nothing here says that the classical algorithms are broken.

## Versioning

**PATCH (`4.4.1`).** It corrects the templates of 4.4.0, and the checker does not read it. Existing projects keep working. A project that copies the new `deny.toml` has to change
the two features first; see the [migration guide](../../guides/migration-paths.md).
