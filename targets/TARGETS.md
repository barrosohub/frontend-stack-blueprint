---
title: "Deployment Targets — Overview"
version: "4.4.1"
updated: "2026-12-26"
tier: 2
---

# Deployment Targets

## Concept

The stack (defined in `stack/`) says how to write the code. A **deployment
target** says where it runs. A web interface runs in the browser unless the
project says otherwise. A backend or a tool uses the
[table for Rust projects](#backend-and-tools-where-it-runs).

## Agent Instructions

```
1. ALWAYS start with the stack of the project: frontend, Rust, or both
2. ONLY consult targets/ if the project requires it
3. Web interface doesn't specify where it runs → use the Browser target and document support policy
4. Every target inherits the applicable Production Reliability profile
5. Web frontend needs hosting → use Cloudflare Workers Static Assets (Cloudflare-First Deployment Policy, mandatory #1 default)
6. Existing Pages project MAY stay on Pages; do not force a migration without a runtime benefit, and never choose Pages for a new project
7. Vercel, Netlify, or any other host ONLY on explicit developer request or a recorded constraint that rules Cloudflare out
8. Project asks for desktop/mobile/PWA → consult relevant target
9. Backend or tool → use the table "Backend and Tools: Where It Runs"; the project's own server needs no exception
10. Ambiguous context → ASK the developer. NEVER guess.
```

## Backend and Tools: Where It Runs

| What you build                        | Where it runs                                                                                                                                                |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Rust API, or MCP server over HTTP     | [Your own server](own-server.md). Next step: [Cloudflare Containers](cloudflare-containers.md) (paid plan). Workers when every crate compiles to WebAssembly |
| Worker that reads Cloudflare Queues   | Cloudflare Workers, with no page: see the [template](../templates/cloudflare-queues.md)                                                                      |
| Process that takes jobs from Postgres | A server that is always on. A container that sleeps runs no jobs                                                                                             |
| Command-line tool, or MCP over stdio  | The computer of the person who uses it. There is no host: publish a binary                                                                                   |

## Available Targets

| Target                               | When to Use                                                    | Adds                                                                     |
| ------------------------------------ | -------------------------------------------------------------- | ------------------------------------------------------------------------ |
| **Browser** (default)                | Every web project                                              | + Baseline policy, browser matrix, preview/smoke/rollback                |
| **Cloudflare Workers Static Assets** | ⭐ Every web frontend (mandatory #1 default)                   | + Static assets, Wrangler, optional `@cloudflare/vite-plugin` & previews |
| **Cloudflare Platform Capabilities** | Cloudflare Workers requiring edge runtime/AI/realtime bindings | + DO SQLite, Queues, Workflows, AI, Realtime, Browser Run, Containers    |
| **Your own server**                  | A Rust API (default host)                                      | + Dockerfile, Docker Compose, Cloudflare Tunnel                          |
| **Cloudflare Containers**            | A Rust API, when nobody can operate a server                   | + Dockerfile, Worker in front, Wrangler                                  |
| **Cloudflare Pages**                 | Existing Pages projects only                                   | + Pages hosting, Wrangler CLI                                            |
| **Vercel**                           | Explicit request or recorded Cloudflare non-fit only           | + Vercel platform, optional Vercel CLI                                   |
| **Electron**                         | Desktop, JS-only team, max compat                              | + Electron ≥45, Forge 8                                                  |
| **Tauri**                            | Desktop lightweight, minimal bundle, Rust                      | + Tauri ≥2.11.1, Rust, Tauri plugins                                     |
| **PWA**                              | Web with offline capability                                    | + vite-plugin-pwa ≥2.0                                                   |

## Quick Comparison: Cloudflare Workers vs Pages vs Vercel

| Dimension        | Workers Static Assets                                       | Cloudflare Pages                     | Vercel                     |
| ---------------- | ----------------------------------------------------------- | ------------------------------------ | -------------------------- |
| Blueprint status | Mandatory #1 default for every web front-end                | Legacy: existing Pages projects only | Explicit request only      |
| Optional runtime | Worker in the same deployment (`@cloudflare/vite-plugin`)   | Pages Functions                      | Vercel Functions           |
| CLI path         | Wrangler (`deploy` / `preview`)                             | Wrangler                             | Vercel CLI                 |
| Best fit         | Static assets with a current, extensible Cloudflare runtime | Maintaining existing Pages projects  | Explicit Vercel preference |

Cloudflare Workers Static Assets is the mandatory #1 default for every web
front-end (Cloudflare-First Deployment Policy). Cloudflare Pages is legacy and
only for existing Pages projects; never choose it for a new project, even on
request. Vercel, Netlify, or any other host is used only on explicit developer
request or a recorded constraint that rules Cloudflare out. Keep an existing
Pages project on Pages unless the team needs Worker-specific capabilities or has
approved a migration. Neither target implies D1, KV, R2, or Workers runtime
bindings unless product capabilities activate them.

## Quick Comparison: Electron vs Tauri

| Dimension   | Electron           | Tauri v2            |
| ----------- | ------------------ | ------------------- |
| Bundle size | 80–150 MB          | 3–10 MB             |
| RAM idle    | 200–300 MB         | 30–40 MB            |
| Startup     | 1–2 sec            | <500 ms             |
| Backend     | Node.js            | Rust                |
| UI engine   | Chromium bundled   | Native WebView      |
| Consistency | Pixel-perfect      | May vary            |
| Mobile      | ❌                 | ✅                  |
| Security    | Permissive default | Restrictive default |
| Maturity    | 10+ years          | Stable since 2024   |

If desktop is required but target not specified → agent MUST present
this comparison and **ask the developer**.

## Details

- [Browser](browser.md)
- [Cloudflare Workers Static Assets](cloudflare-workers-static-assets.md)
- [Cloudflare Platform Capabilities (Workers-only GA)](cloudflare-platform-capabilities.md)
- [Your Own Server](own-server.md)
- [Cloudflare Containers](cloudflare-containers.md)
- [Cloudflare Pages](cloudflare-pages.md)
- [Vercel](vercel.md)
- [Electron](electron.md)
- [Tauri](tauri.md)
- [PWA](pwa.md)
