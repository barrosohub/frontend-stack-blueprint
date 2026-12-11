---
title: "Cloudflare Workers Static Assets vs Pages vs Vercel"
updated: "2026-12-11"
tier: 3
---

# Cloudflare Workers Static Assets vs Pages vs Vercel

## Decision

Cloudflare is the mandatory #1 deployment platform for every web front-end
(Cloudflare-First Deployment Policy, ADR-031): use Workers Static Assets, plus
`@cloudflare/vite-plugin` when a Worker runtime is needed. Keep Cloudflare Pages
supported for existing projects only. Vercel, Netlify, and other hosts are used
only on explicit developer request or a recorded constraint that rules Cloudflare out.

## Reasons

1. **Current platform path** — Workers Static Assets serves static Vite output
   and can add request-time Worker behavior without changing deployment products.
2. **Migration restraint** — Existing Pages projects are supported; a default
   change is not sufficient reason to migrate a healthy production site.
3. **Capability boundaries** — Neither Cloudflare target implies D1, KV, or R2.
4. **CLI and Git flows** — Wrangler owns Cloudflare preview/deployment; Pages
   remains available for teams that explicitly want its Git flow.
5. **Provider flexibility** — Vercel remains approved when requested or when its
   operational model is a better fit.

## Comparison Matrix

| Dimension | Workers Static Assets | Cloudflare Pages | Vercel |
| --- | --- | --- | --- |
| Blueprint status | Mandatory #1 default | Existing projects only | Explicit request only |
| Optional request runtime | Worker | Pages Functions | Vercel Functions |
| CLI path | Wrangler | Wrangler | Vercel CLI |
| Use when explicitly requested | ✅ | ✅ | ✅ |

## Agent Behavior

If the project needs cloud frontend hosting:

1. Use Workers Static Assets for every new web project
2. Keep an existing Pages project unless migration has an approved benefit
3. Use Pages, Vercel, Netlify, or another host only when the developer explicitly requests it or a recorded constraint rules Cloudflare out
4. Keep all choices in `targets/`, not in the mandatory core stack

## Status

Workers Static Assets is the mandatory #1 default. Pages (existing projects) and
Vercel (explicit request) remain supported.
