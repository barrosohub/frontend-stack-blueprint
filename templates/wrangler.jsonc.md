---
title: "Template: Cloudflare Workers Static Assets (wrangler.jsonc)"
version: "4.4.1"
updated: "2026-12-26"
tier: 2
---

# `wrangler.jsonc` Template

Use this template for new Cloudflare-hosted frontend projects using Workers
Static Assets. Install Wrangler as a project development dependency rather than
relying on an unpinned global binary:

```bash
pnpm add -D wrangler@^4.173.1
```

Wrangler 4 needs Node.js 22.19 or later.

Add scripts to `package.json` so preview and deploy align with [`profiles/cloudflare-worker-app.json`](../profiles/cloudflare-worker-app.json):

```json
{
  "scripts": {
    "preview": "wrangler preview",
    "deploy": "wrangler deploy"
  }
}
```

This `preview` creates a remote Preview. To serve the build on your machine, use `pnpm exec vite preview`, as the
[Playwright template](playwright.config.md) does.

```jsonc
// wrangler.jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "my-frontend",
  "compatibility_date": "2026-12-06",
  "assets": {
    "directory": "./dist",
    "not_found_handling": "single-page-application",
  },
  // `wrangler preview` requires this block. Put staging bindings here when the Worker has any.
  "previews": {},
  // Enable when deploying a Worker entry or requiring edge logs/traces:
  // "observability": {
  //   "enabled": true,
  //   "logs": { "enabled": true },
  //   "traces": { "enabled": true }
  // }
}
```

## Optional: Unified Vite 8 + Worker Runtime

Only when the app includes an API/BFF Worker alongside the frontend:

```bash
pnpm add -D @cloudflare/vite-plugin@^1.72.0
```

Add `cloudflare()` from `@cloudflare/vite-plugin` to `vite.config.ts` so Vite dev/build
and local OpenTelemetry traces integrate directly with the Workers runtime.

## Key Points

- Static-only frontends do not need a Worker entry point (`main`). Add one only
  when request-time API routes, SSR, or Cloudflare bindings are required.
- Build first with `pnpm build`, then preview locally (`pnpm exec wrangler dev`),
  create an isolated branch preview (`pnpm exec wrangler preview`), or deploy
  (`pnpm exec wrangler deploy`).
- Keep environment-specific routes, D1/KV/R2/Hyperdrive/DO/AI bindings, and
  secrets out of the shared baseline configuration until their capabilities are
  explicitly active.
