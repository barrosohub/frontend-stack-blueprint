---
title: "Data Access in TypeScript (optional)"
version: "4.5.0"
updated: "2026-12-26"
tier: 1
---

# Data Access in TypeScript (optional)

This layer applies only when the project has a TypeScript server or Worker
and needs ORM-backed relational data access. It is not part of the mandatory
frontend stack.

> A new backend starts in Rust ([ADR-044](../docs/adr/0018-choose-a-stack.md)), with
> [sqlx](../templates/rust-postgres.md) instead of Prisma.

This page is about TypeScript. To choose the database, read [Choose a Database](databases.md). A Rust
backend uses sqlx: see [Rust](rust.md).

## Prisma ORM ≥7

| Attribute   | Value                                            |
| ----------- | ------------------------------------------------ |
| Role        | TypeScript ORM and generated data client         |
| Min Version | ≥7.0                                             |
| Current     | `7.10.1`                                         |
| Status      | ⭐ Recommended optional                          |
| Install     | `pnpm add prisma@^7.10.1 @prisma/client@^7.10.1` |
| Tooling     | `pnpm exec prisma <command>`                     |

> **Version pin notice:** As of `2026-12-24`, npm `prisma@latest` points to
> `8.0.1` (GA since `2026-12-22`) while `@prisma/client@latest` still points to
> `7.10.1`, so an unpinned install mixes majors. Always install Prisma 7
> explicitly with `^7.10.1` until Prisma 8 passes evaluation.

### When to Use

- Use Prisma when the project needs ORM-backed relational data access from backend, server-side, or edge code
- Prefer it when the team wants schema-driven models, generated client APIs, and broad ecosystem support
- Do NOT install it in purely static frontend apps with no backend or edge runtime

### Boundary

- Prisma is a data-access layer, not a frontend state-management solution
- Keep Prisma client usage in trusted backend, worker, API route, or other server-side/edge code
- TanStack Query remains the frontend standard for fetching app data; Prisma does not replace query/cache patterns in the UI layer
- Keep generated client setup, schema files, migrations, and connection credentials outside presentation components
- Use the ESM-first `prisma-client` generator with an explicit output path
- Configure a database driver adapter; Prisma 7 no longer treats the Rust query
  engine as the default client architecture
- Keep `prisma.config.ts` responsible for CLI configuration and environment loading

### Cloudflare D1 & Hyperdrive Caveats

- Prisma officially documents support for Cloudflare D1 (SQLite semantics)
- If the project uses D1 with Prisma, follow the official Prisma + D1 guide
- Do NOT document `Prisma Migrate` as the default D1 workflow in this blueprint
- When connecting Cloudflare Workers to **Neon Postgres** (or external PostgreSQL) via Prisma driver adapters, use **Cloudflare Hyperdrive** ([managed-services.md](managed-services.md#postgres-edge-acceleration-optional-cloudflare-workers-cloudflare-hyperdrive)) for global connection pooling and query caching
- Treat D1-specific schema and deployment steps as provider-specific setup, not as the generic default Prisma workflow

### Prisma vs Drizzle ORM

- Prisma is approved on its stable `v7` release line (`7.10.1`); Prisma 8 (`8.0.1`) is GA but not yet promoted
- Drizzle ORM remains under evaluation until `1.0` (`1.0.0-rc.6`) reaches GA (`0.45.4` is the `latest` stable tag)
- This blueprint does not promote Prisma 8 or Drizzle 1.0 RC into the approved stack yet

### Official CLI-First + Impact Preflight

- Prisma has an official CLI for initialization, client generation, schema introspection, and related workflows
- Apply Impact Preflight before Prisma CLI commands that initialize schema, generate clients, or alter database state
- If impact is non-trivial or uncertain, ask the developer before running the CLI

### References

- Prisma docs: [Prisma ORM 7](https://www.prisma.io/docs/orm/v7)
- Prisma docs: [Cloudflare D1 guide](https://www.prisma.io/docs/guides/cloudflare-d1)
- Drizzle docs: [Overview](https://orm.drizzle.team/docs/overview)
