---
title: "ADR-029: Cloudflare 2026 Ecosystem Expansion (v3.1.0)"
version: "3.1.0"
updated: "2026-12-06"
tier: 3
---

# ADR-029: Cloudflare 2026 Ecosystem Expansion

- **Status:** Accepted (`2026-12-06`)
- **Supersedes / Updates:** Extends [ADR-015](../../rationale/why-cloudflare-r2.md),
  [ADR-019](../../rationale/cloudflare-pages-vs-vercel.md),
  [ADR-021](../../rationale/why-cloudflare-d1.md), and
  [ADR-022](../../rationale/why-cloudflare-kv.md) within Blueprint `3.1.0`.

## Context

During 2026 (Agents Week Apr/Aug 2026, Birthday Week Sep–Oct 2026, VoidZero joining
Cloudflare, and ongoing Worker/AI platform updates through December 2026),
Cloudflare expanded from CDN + basic serverless bindings into a full-stack edge
developer platform covering Vite runtime integration (`@cloudflare/vite-plugin`),
branch-isolated Worker Previews, Web Vitals RUM, Turnstile, Hyperdrive, media
optimization (Images/Stream), AI Gateway/Search, Durable Objects SQLite, Queues,
Workflows, Realtime, Browser Run, and Containers/Sandboxes.

A 12-specialist blueprint audit on `2026-12-06` evaluated which additions belong
in a platform-agnostic Frontend Stack Blueprint without bloating the `core` layer,
violating YAGNI, or promoting pre-GA Beta tools prematurely.

## Decision

1. **Preserve a 100% cloud-agnostic core:** No Cloudflare service or package is
   ever installed during base setup. All additions remain capability-gated.
2. **Promote verified GA Cloudflare frontend/BFF services to `stack/managed-services.md` & `stack/observability.md`:**
   - **Cloudflare Hyperdrive** (official Neon Postgres ↔ Workers pooling/cache bridge)
   - **Cloudflare Turnstile** (privacy-first bot protection with mandatory server `siteverify`)
   - **Cloudflare Images & Stream** (edge image transformations and adaptive video for LCP/CLS)
   - **Cloudflare AI Gateway** (model-agnostic BFF proxy protecting API keys and budgets)
   - **Cloudflare Web Analytics** (free cookie-less Core Web Vitals RUM) + **Workers Observability / Traces** (OTel export)
   - Document **Workers KV Instant** (Quicksilver) under KV while clarifying KV remains eventually consistent.
3. **Modernize the Cloudflare target & separate Workers-only runtime extensions:**
   - Upgrade [targets/cloudflare-workers-static-assets.md](../../targets/cloudflare-workers-static-assets.md)
     to cover **`@cloudflare/vite-plugin` (`^1.72.0` GA)**, **Worker Previews**
     (`wrangler preview`), **Version URLs**, **Cloudflare Access** for private
     previews, **Protected Quick Tunnels**, and **Workers Traces / OTel**.
   - Place Workers-only GA runtime bindings (**Durable Objects SQLite + WebSockets**,
     **Queues**, **Workflows**, **Workers AI**, **Vectorize**, **AI Search**,
     **Realtime**, **Browser Run**, and **Containers & Sandboxes**) in a dedicated,
     capability-gated catalog: [targets/cloudflare-platform-capabilities.md](../../targets/cloudflare-platform-capabilities.md).
4. **Add conformance profile & agent eval:** Introduce [`profiles/cloudflare-worker-app.json`](../../profiles/cloudflare-worker-app.json)
   and scenario `cloudflare-static-spa-with-form` in [`evals/scenarios.json`](../../evals/scenarios.json)
   to enforce Wrangler config hygiene while forbidding speculative D1/DO/AI/Container activation.
5. **Defer 2026 Betas and exclude non-frontend tools:**
   - Defer **Cloudflare Flagship** (Public Beta — monitor OpenFeature progress vs Statsig),
     **Cloudflare Email Service / Email Sending** (Public Beta — keep Resend as GA default),
     **Secrets Store** (Beta), **Agents SDK** (`agents@0.34.1`, pre-1.0),
     **`@cloudflare/vite-plugin@v2` + `cf` CLI** (Beta), and **K2 / Artifacts / Monetization Gateway (x402)**
     to [backlog/under-evaluation.md](../../backlog/under-evaluation.md).
   - Explicitly exclude **Basin** (data analytics), **Vinext** (Next.js-specific),
     **EmDash** (Astro CMS), and **Cloudflare OS** from blueprint scope.

## Consequences

- Teams adopting Cloudflare get an authoritative, up-to-date 2026 map from static
  SPAs up to stateful/AI/realtime edge architectures without leaving the blueprint.
- Non-Cloudflare targets (Browser-only, Vercel, Electron, Tauri) experience zero
  dependency or context bloat.
