---
title: "Cloudflare Workers Static Assets Target"
version: "4.4.1"
updated: "2026-12-26"
tier: 2
target: "cloudflare-workers-static-assets"
---

# Cloudflare Workers Static Assets Target

> **Mandatory #1 default deployment target for every web front-end** (Cloudflare-First Deployment Policy). Add `@cloudflare/vite-plugin` when a Worker runtime or bindings are needed.

## When to Use

- A new project needs Cloudflare-hosted static assets
- The frontend may later need a Worker request handler, routing, or bindings
- One deployment should own both static assets and optional edge behavior

## Stack Addition

| Technology                | Status                              | Usage                                                                |
| ------------------------- | ----------------------------------- | -------------------------------------------------------------------- |
| Workers Static Assets     | ⭐ Mandatory #1 default             | Serve Vite `dist/` assets                                            |
| Wrangler                  | Required deployment CLI (`4.173.1`) | Build, preview, deploy, and manage bindings                          |
| `@cloudflare/vite-plugin` | Optional GA (`^1.72.0`, `1.x` line) | Run Vite 8 + Worker runtime, bindings, and local OTel traces unified |

> Note: version 2 of the plugin and the `cf` CLI are GA since `2026-12-08`, and npm
> `latest` is 2.x. The blueprint stays on Wrangler 4 with plugin 1.x while it
> [evaluates the move](../backlog/under-evaluation.md), and Wrangler cannot deploy what plugin 2 builds.
> Always write the version: `@cloudflare/vite-plugin@^1.72.0`.

## Baseline Configuration

Create `wrangler.jsonc` from [templates/wrangler.jsonc.md](../templates/wrangler.jsonc.md):

```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "my-frontend",
  "compatibility_date": "2026-12-06",
  "assets": {
    "directory": "./dist",
    "not_found_handling": "single-page-application",
  },
  // `wrangler preview` requires this block.
  "previews": {},
}
```

Use `pnpm build`, then `pnpm exec wrangler deploy`. Pin Wrangler (`^4.173.1`)
in the project's development dependencies; do not depend on an unpinned global install.
When adding a Worker API/BFF alongside Vite, install `@cloudflare/vite-plugin@^1.72.0`
and configure it in `vite.config.ts`.

## Previews, Security & Observability (2026 Baseline)

- **Worker Previews & Version URLs:** Use `pnpm exec wrangler preview` for
  branch-isolated environments (separate URL, config, bindings, and telemetry)
  or Version URLs for immutable pre-release smoke tests and fast rollback.
  A Version URL uses the **production** bindings, and Cloudflare deletes old
  versions [after 30 days](https://developers.cloudflare.com/changelog/post/2026-11-19-workers-pages-version-retention/).
- **Private Preview Protection:** Gate staging or private preview URLs behind
  **Cloudflare Access** before sharing sensitive pre-release builds.
- **Protected Quick Tunnels:** For ephemeral local dev sharing without configuring
  a domain, use Quick Tunnels with email allowlist authentication.
- **Workers Observability & Traces:** Enable Workers logs/traces (with local OTel
  capture in `vite dev`/`wrangler dev`) and export to OpenTelemetry collectors
  when distributed tracing applies (`stack/observability.md`).

## Rules & Conformance

- A static-only project does not need a Worker entry point
- Add a Worker handler only when request-time behavior is required
- Validate SPA fallback behavior and cache headers in preview before production
- D1, KV, R2, Hyperdrive, Turnstile, AI Gateway, Durable Objects, Queues,
  Workflows, Realtime, Browser Run, and Containers are optional capabilities —
  never implicit defaults; see [Cloudflare Platform Capabilities](cloudflare-platform-capabilities.md)
- Keep environment-specific names, routes, and bindings out of shared baseline config
- Enable [`profiles/cloudflare-worker-app.json`](../profiles/cloudflare-worker-app.json)
  in `blueprint.config.json` when a **React app** deploys to Cloudflare Workers.
  The profile requires React and Vite, so a backend uses `rust-api` or `rust`

## Migration from Pages

Migration is optional. First inventory redirects, headers, environment variables,
Functions, custom domains, and preview behavior. Create a parallel preview,
exercise critical routes, then switch traffic with a documented rollback.
