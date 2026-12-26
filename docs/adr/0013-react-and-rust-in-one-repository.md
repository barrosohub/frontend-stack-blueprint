---
title: "ADR-039: React and Rust in One Repository (v4.3.0)"
version: "4.3.0"
updated: "2026-12-25"
tier: 3
---

# ADR-039: React and Rust in One Repository

- **Status:** Accepted (`2026-12-25`)
- **Related:** Builds on [ADR-035](0009-rust-stack.md), which already commits an OpenAPI file.

## Context

The blueprint covered a React app and a Rust API, but not how they meet. Agents wrote the types of
each response by hand, so a change in Rust broke a screen only at runtime.

## Decision

1. **Layout.** `apps/web` and `apps/api`, with a pnpm workspace in the root. The crate stays
   independent; a Cargo workspace still starts with the second crate.
2. **Contract.** utoipa writes `openapi.json`, and Orval turns it into Zod schemas. Both are
   committed, and CI fails when one is stale.
3. **Schemas only.** Orval can also write a client and React Query hooks. The project keeps its own
   `request` function, so timeouts, cancellation, and errors behave the same for every call.
4. **One origin.** The API answers under `/api`. One Cloudflare Worker serves the web app and forwards
   `/api/*` to the container; Vite does the same in development. The login cookie needs no CORS.
5. **Two projects for the checker.** Each app has its own `blueprint.config.json`. No profile combines
   them, because their requirements do not overlap.

## Alternatives

- **openapi-typescript:** its types disappear at runtime, and the frontend rules require validation.
- **Hey API:** still below 1.0 on this date.
- **Types from Rust without OpenAPI:** ties the web app to Rust and gives nothing to other clients.

## Versioning

**MINOR (`4.3.0`).** The template and the rules are new defaults. No project that conforms to `4.2.0`
stops conforming.

## Consequences

- `scripts/test-full-stack-template.mjs` builds the repository, reads the API through the web app, and
  renames a field to prove that each check fails in turn.
- A real deployment to Cloudflare has not been measured, as in ADR-035.
