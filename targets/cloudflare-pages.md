---
title: "Cloudflare Pages Target"
version: "3.4.0"
updated: "2026-12-11"
tier: 2
target: "cloudflare-pages"
---

# Cloudflare Pages Target

> Legacy target: strictly for maintaining existing Cloudflare Pages projects. Never choose Pages for a new project, even on request. New web front-ends use [Workers Static Assets](cloudflare-workers-static-assets.md) (Cloudflare-First Deployment Policy, mandatory #1 default).

## When to Use

- The project already deploys through Cloudflare Pages and needs maintenance,
  fixes, or continued operation on Pages
- An existing Pages project keeps its git-connected deployments and preview
  environments

Do not use this target for a new project. A new web front-end deploys to
[Workers Static Assets](cloudflare-workers-static-assets.md).

## Stack Addition

| Technology       | Status                          | Usage                                           |
| ---------------- | ------------------------------- | ----------------------------------------------- |
| Cloudflare Pages | Legacy (existing projects only) | Git integration or direct deployment of `dist/` |
| Wrangler         | Optional CLI                    | `pnpm dlx wrangler@4 pages deploy dist`         |

## Deployment Pattern

- Build with the stack default command: `pnpm build`
- Deploy the generated `dist/` output
- Prefer git-connected Pages projects for continuous deployment
- Use Wrangler for explicit CLI-driven deploys or scripted automation
- For a new web front-end, do not use this flow; use
  [Workers Static Assets](cloudflare-workers-static-assets.md), the mandatory #1 default

## Key Considerations

- Cloudflare Pages is a deployment target, not a replacement for the stack core
- Frontend hosting does not force a backend architecture
- Environment variables, preview environments, and custom domains should be configured per project
- If the project also uses Cloudflare R2, Pages keeps the provider surface more consistent
- Cloudflare D1, Cloudflare KV, and Cloudflare R2 remain optional service choices; do not infer them for purely static Pages projects
- Only add Cloudflare data services when the project also has Functions, Workers, or other server-side/edge runtime needs

## Agent Rule

Do not migrate a healthy Pages project automatically. Never choose Pages for a
new project, even when the developer asks for its Git deployment model; new web
front-ends use Workers Static Assets, the mandatory #1 default (Cloudflare-First
Deployment Policy).
