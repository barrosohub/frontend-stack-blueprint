---
title: "Cloudflare Platform Capabilities (optional)"
version: "4.5.0"
updated: "2026-12-26"
tier: 2
scope: "optional-capability-gated"
---

# Cloudflare Platform Capabilities (optional)

> Capability-gated GA runtime extensions for applications deployed on
> Cloudflare Workers. Static-only frontends and non-Cloudflare projects MUST NOT
> add these bindings or dependencies.

## Activation Gate

Enable capabilities from this document ONLY when:

1. The project deploys a Cloudflare Worker: with a [web app](cloudflare-workers-static-assets.md), in front of a
   [Rust API](cloudflare-containers.md), or alone, as a [queue consumer](../templates/cloudflare-queues.md).
2. An explicit product requirement demands the specific runtime capability.
3. Access boundaries, quotas, telemetry/privacy rules, and failure recovery are
   documented before provisioning bindings in `wrangler.jsonc`.

Portable capabilities (Turnstile, Neon + Hyperdrive, Images, Stream, and AI Gateway)
also appear in [Managed Services](../stack/managed-services.md). This document
governs **Workers-native runtime extensions**.

The bindings work in TypeScript and, except Workflows, in Rust with the
[`worker` crate](https://developers.cloudflare.com/workers/languages/rust/). Where this page names Zod or Prisma, a
Rust Worker uses serde types and `tokio-postgres`.

## Storage & State Decision Matrix

Choose the simplest storage primitive that matches the consistency model:

| Requirement                                         | Approved Choice                                   | Why / Guardrail                                                            |
| --------------------------------------------------- | ------------------------------------------------- | -------------------------------------------------------------------------- |
| Full Postgres SQL, branching                        | **Neon Postgres** (+ **Hyperdrive** from Workers) | Hyperdrive pools and caches Postgres connections across edge locations     |
| Simple serverless SQL on Cloudflare                 | **Cloudflare D1**                                 | SQLite semantics; do not use when full Postgres features are required      |
| Strong single-entity consistency, rooms, WebSockets | **Durable Objects (SQLite)**                      | Up to 10 GB for each object, or 1 GB on the free plan; replaces KV locking |
| Read-heavy globally replicated config/cache         | **Cloudflare KV**                                 | Eventually consistent only                                                 |
| User files, assets, blobs                           | **Cloudflare R2**                                 | S3-compatible object storage; optimize images/video via Images or Stream   |

## GA Edge Capabilities Catalog

### 1. Durable Objects (SQLite + WebSockets Hibernation)

- **When to use:** Real-time collaboration hosts (such as [Yjs](../stack/advanced-capabilities.md#collaborative-state)),
  presence/chat rooms, per-tenant coordination, rate-limiters, or strongly
  consistent state per logical entity.
- **Boundary:** Never put durable transactional state in Workers KV. Keep WebSocket
  hibernation handlers typed and validate every client frame at the boundary: Zod in
  TypeScript, serde types in Rust.

### 2. Queues & Workflows

Choose with [Queues and Background Jobs](../stack/messaging.md), and start from the
[template](../templates/cloudflare-queues.md).

- **Queues — when to use:** Background jobs, webhook ingestion, R2/Stream event
  subscriptions, and decoupling slow work from user-facing HTTP latency.
- **Workflows — when to use:** Durable multi-step execution with retries, sleep,
  and human-in-the-loop approvals triggered by the UI.
- **Boundary:** Put idempotency keys on trigger endpoints. When a page starts the work,
  show its pending status with TanStack Query.

### 3. AI Gateway + Workers AI + Vectorize + AI Search

- **AI Gateway (recommended proxy):** Place model calls behind AI Gateway on a
  Worker, or in a Rust API, to protect provider API keys, enforce rate limits, inspect _User
  Insights_, and enable response caching. _Auto Router_ and the _Web Search API_ are in beta.
- **Workers AI / Vectorize / AI Search (GA Oct 2026):** Use Workers AI for
  serverless edge inference, Vectorize for custom vector indexes, and AI Search
  (ex-AutoRAG) when the product wants a fully managed index/RAG pipeline over R2
  or crawled content. [Vector Search](../stack/vector-search.md) says when a project
  needs an index, and when pgvector is the better choice.
- **Boundary:** NEVER embed LLM API keys in `VITE_*` variables or execute raw
  prompt injection sinks directly in browser components.

### 4. Cloudflare Realtime (TURN / SFU / RealtimeKit)

- **When to use:** Products requiring embedded WebRTC audio/video rooms, screen
  sharing, or managed NAT traversal (`TURN` GA) without operating SFU/TURN servers.
- **Boundary:** Generate session/participant tokens strictly on a trusted Worker
  or backend after authorization checks.

### 5. Browser Run (ex-Browser Rendering)

- **When to use:** Server-side Playwright/Chromium tasks on Workers such as PDF
  export, dynamic OpenGraph images, or authenticated snapshot generation.
- **Boundary:** Browser Run complements runtime features; it does **not**
  replace CI Playwright E2E gates (`stack/reliability.md`).

### 6. Containers & Sandboxes

- **When to use:** Heavy non-JS workloads, custom binaries, or isolated
  execution sandboxes orchestrated from Workers/Durable Objects (for example,
  a cloud shell backing `@xterm/xterm` when an authorized remote sandbox is
  explicitly required).
- **Guardrail:** Containers are GA (with filesystem snapshots still in Beta as
  of `2026-12-06`). Never spin up Containers for static UI or for a
  standard CRUD API in TypeScript, which runs on Workers. For a Rust API, Containers is the step after
  [your own server](own-server.md). See [Cloudflare Containers](cloudflare-containers.md).

## Deferred Betas & Explicit Exclusions

- **Tracked in [Under Evaluation](../backlog/under-evaluation.md) (not GA yet):**
  Cloudflare **Flagship** (Public Beta — OpenFeature edge feature flags vs
  Statsig), **Secrets Store** (Beta + Varlock), **Agents SDK**
  (`agents@0.38.1`, pre-1.0), **KV Instant** (private beta), and
  **K2 / Monetization Gateway (x402)** (Beta).
- **GA, but still under evaluation here:** **`@cloudflare/vite-plugin@v2` + `cf` CLI** and **Artifacts**.
- **Supported while in beta:** Cloudflare **Email Sending**, for transactional email only. See
  [Email](../stack/email.md).
- **Explicitly out of scope for this blueprint:** Cloudflare **Basin**
  (Iceberg data analytics platform), **Vinext** (Next.js compatibility layer),
  **EmDash** (opinionated Astro CMS), and **Cloudflare OS** (waitlist workspace).

## References

- [Cloudflare Workers Static Assets Target](cloudflare-workers-static-assets.md)
- [Cloudflare Worker App Profile](../profiles/cloudflare-worker-app.json)
- [Managed Services](../stack/managed-services.md)
- [Cloudflare Developer Docs](https://developers.cloudflare.com/)
