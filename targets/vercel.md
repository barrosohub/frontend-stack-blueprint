---
title: "Vercel Target"
version: "3.4.0"
updated: "2026-12-11"
tier: 2
target: "vercel"
---

# Vercel Target

> Secondary target, never the default. Use only when the developer explicitly requests Vercel or a recorded constraint rules out Cloudflare Workers Static Assets (Cloudflare-First Deployment Policy). The same rule applies to Netlify and other hosts.

## When to Use

- The developer explicitly requests Vercel
- The team or organization is already standardized on Vercel
- Project workflows depend on Vercel-specific platform features
- Cloudflare is not a good fit for the deployment constraints

## Stack Addition

| Technology | Status                    | Usage                                           |
| ---------- | ------------------------- | ----------------------------------------------- |
| Vercel     | ✅ Secondary cloud target | Git integration or dashboard-driven deployments |
| Vercel CLI | Optional CLI              | `pnpm dlx vercel@68`                            |

## Deployment Pattern

- Build with the stack default command: `pnpm build`
- Point the deployment to the generated frontend output when needed
- Prefer the platform integration that matches the team workflow: git import, dashboard, or CLI

## Key Considerations

- Vercel is approved, but Cloudflare Workers Static Assets is the mandatory #1 default
- Use it when explicitly requested or when Cloudflare is not the right operational fit
- Keep deployment-provider decisions outside the mandatory core stack unless the project scope requires them

## Agent Rule

If the developer explicitly requests Vercel or records why Cloudflare is not a fit, use Vercel. For every other new web
project, use Workers Static Assets; keep existing Pages projects
on Pages unless migration has an approved benefit.
