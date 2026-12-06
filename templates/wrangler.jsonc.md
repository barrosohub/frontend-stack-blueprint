---
title: "Template: Cloudflare Workers Static Assets (wrangler.jsonc)"
version: "3.0.0"
updated: "2026-12-06"
tier: 2
---

# `wrangler.jsonc` Template

Use this template for new Cloudflare-hosted frontend projects using Workers
Static Assets. Install Wrangler as a project development dependency rather than
relying on an unpinned global binary:

```bash
pnpm add -D wrangler@^4.171.0
```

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
}
```

## Key Points

- Static-only frontends do not need a Worker entry point (`main`). Add one only
  when request-time API routes, SSR, or Cloudflare bindings are required.
- Build first with `pnpm build`, then preview locally (`pnpm exec wrangler dev`)
  or deploy (`pnpm exec wrangler deploy`).
- Keep environment-specific routes, D1/KV/R2 bindings, and secrets out of the
  shared baseline configuration until their capabilities are explicitly active.
