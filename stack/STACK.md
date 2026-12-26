---
title: "Frontend Stack: Complete Reference"
version: "4.5.0"
updated: "2026-12-26"
tier: 1
tokens: "~3000"
---

# Frontend Stack: Complete Reference

> This document is the **complete reference** for the frontend stack, with React and
> TypeScript. Backends and tools in Rust have [their own page](rust.md).
> It combines all layers into a single document. For individual layers,
> see the dedicated files in this directory. The [manifesto](../MANIFESTO.md) has the principles behind it.

## Philosophy

This stack is the **reusable base** for any frontend project. It defines:

1. **How to write** — language, typing, code principles
2. **How to install and run** — package manager and runtime defaults
3. **How to build UI** — framework, components, styling, animation
4. **How to manage state and data** — client state, server state, cache
5. **How to preserve design intent** — optional DESIGN.md visual contract and token flow
6. **How to authenticate** — session lifecycle and auth boundary when needed
7. **How to access application data** — ORM and relational data access when needed
8. **How to connect managed services** — database, key-value, object storage, email when needed
9. **How to prove production readiness** — CI, E2E, accessibility, performance, recovery
10. **How to secure boundaries** — environment, supply chain, browser, API contracts
11. **How to build and test** — build tool, test runners, quality gates
12. **How to handle content** — rich text, syntax, i18n
13. **How to add advanced surfaces** — capability-gated tables, charts,
    diagrams, editors, terminals, collaboration, and document viewers
14. **How to observe** — capability-gated errors, tracing, feature flags
15. **How agents consume it** — validated profiles, generated contracts, conformance, and evals
16. **How to extend** — icons and future complements

Four cross-cutting policies apply to every layer:

- **Cloudflare-First Deployment Policy (mandatory, top priority):** every web
  front-end deploys to Cloudflare Workers Static Assets by default, with
  `@cloudflare/vite-plugin` when a Worker runtime is needed. Pages is for
  existing projects; Vercel, Netlify, or other hosts need an explicit request or
  a recorded constraint that rules Cloudflare out.

- **Vite-First Build Policy (mandatory, top priority):** Vite ≥8 (Rolldown +
  Oxc) is the dev server, build tool, and plugin host for every web UI, and
  Vitest runs on the same pipeline. SSR/SSG stays Vite-based; other bundlers and
  non-Vite meta-frameworks are banned unless a time-boxed waiver records explicit
  developer approval.
- **Native-Speed Tooling Policy:** prefer GA Rust/native-compiled tooling on the
  build and test critical path (Rolldown, Oxc, Lightning CSS, Tailwind Oxide,
  pnpm 12). Pre-1.0 tools stay under evaluation until their promotion gates pass.
- **Lowest total cost:** start with a free tier or with no new component, and
  record the limit that made the project pay. See [Cost](../guides/cost.md).

What this stack **does NOT define** (project-dependent):

- Where the frontend runs (browser, Electron, Tauri, mobile webview)
- Whether it needs SSR/SSG (when it does, the SSR framework must be Vite-based)
- Which backend/API it consumes

Those are **deployment targets** in `targets/`; hosting a web front-end always
defaults to Cloudflare Workers Static Assets.
A new backend uses [Rust](rust.md) first
([ADR-044](../docs/adr/0018-choose-a-stack.md)). The server-side rows below are for
a thin layer on Workers and for servers that are already in TypeScript.
Every new web front-end deploys to Cloudflare Workers Static Assets by default
(Cloudflare-First Deployment Policy). Existing Pages projects remain supported,
and Vercel or Netlify are used only on explicit request or a recorded Cloudflare
non-fit, without making any cloud provider part of the mandatory core stack.

## Stack Overview

| Layer                                      | Technology                                                               | Version                | Status                                                         |
| ------------------------------------------ | ------------------------------------------------------------------------ | ---------------------- | -------------------------------------------------------------- |
| Language                                   | TypeScript                                                               | ≥7.0 (`7.0.2`)         | ✅ Core                                                        |
| UI Framework                               | React                                                                    | ≥19.2.9 (`19.3.1`)     | ✅ Core                                                        |
| Routing (default)                          | TanStack Router                                                          | ≥1.0 (`1.171.0`)       | ✅ Core                                                        |
| Routing (alt)                              | React Router                                                             | ≥8.5.1 (`8.5.4`)       | ✅ Core                                                        |
| Package Manager                            | pnpm                                                                     | ≥12.10 (`12.29.0`)     | ⭐ Default                                                     |
| Runtime (default)                          | Node.js                                                                  | 26 LTS; ≥22.22         | ✅ Core                                                        |
| Runtime (alt)                              | Bun                                                                      | ≥1.0                   | ✅ Alternative                                                 |
| Build                                      | Vite                                                                     | ≥8.3.7 (`8.4.2`)       | ⭐ Mandatory (top priority)                                    |
| Unit/integration test                      | Vitest                                                                   | ≥5.0.5 (`5.1.2`)       | ✅ Core                                                        |
| Production E2E                             | Playwright                                                               | ≥1.61 (`1.66.0`)       | ✅ Required for deployed user-facing apps                      |
| Accessibility                              | WCAG 2.2 AA + axe + manual evaluation                                    | `4.14.1`               | ✅ Required by applicable profile                              |
| Quality                                    | Protected CI + Husky + lint-staged + Oxlint + Prettier                   | Oxlint `1.99.0`        | ✅ Core                                                        |
| Browser policy                             | Baseline Widely Available + explicit exceptions                          | current baseline       | ✅ Core                                                        |
| API boundary                               | fetch + AbortSignal + Zod + MSW                                          | MSW ≥3 (`3.0.10`)      | ✅ Required when networked                                     |
| Performance                                | Core Web Vitals + route budgets                                          | field + lab            | ✅ Required for production services                            |
| Security                                   | Typed env + supply-chain gates + CSP                                     | policy                 | ✅ Core                                                        |
| UI (headless)                              | Base UI                                                                  | ≥1.6 (`1.9.0`)         | ⭐ New-project default                                         |
| UI (headless alternatives)                 | Radix UI / React Aria Components                                         | `1.3.4` / `1.23.0`     | ✅ Supported                                                   |
| UI (headless)                              | Floating UI                                                              | 0.27.20                | ✅ Core                                                        |
| UI (headless)                              | Embla Carousel                                                           | 8.6.0                  | ✅ Core                                                        |
| UI (headless)                              | cmdk                                                                     | 1.1.1                  | ✅ Core                                                        |
| UI (pre-styled)                            | shadcn/ui CLI                                                            | 4.24.1                 | ⭐ Recommended                                                 |
| Styling                                    | Tailwind CSS                                                             | ≥4.0 (`4.3.5`)         | ✅ Core                                                        |
| Styling                                    | clsx + tailwind-merge                                                    | 2.1.1 / 3.7.3          | ✅ Core                                                        |
| Animation                                  | Motion (`motion`)                                                        | ≥15.0 (`15.0.2`)       | ✅ Core                                                        |
| Design contract (optional)                 | DESIGN.md                                                                | pre-1.0 / CLI 0.5.0    | 🧪 Provisional                                                 |
| Forms                                      | React Hook Form                                                          | ≥7.55 (`7.93.0`)       | ✅ Core                                                        |
| Validation                                 | Zod                                                                      | ≥4.6.6 (`4.6.7`)       | ✅ Core                                                        |
| Data Access (optional)                     | Prisma                                                                   | ≥7.0 (`7.10.1` pinned) | ⭐ Recommended for relational data in a TypeScript server      |
| Authentication (optional)                  | Better Auth                                                              | ≥1.7.16 (`1.7.30`)     | ⭐ Recommended for login in a TypeScript server                |
| Managed DB (optional)                      | Neon Postgres                                                            | Managed service        | ⭐ Recommended when Postgres is needed                         |
| Managed DB (optional, Cloudflare-specific) | Cloudflare D1                                                            | Managed service        | ⭐ Recommended when Cloudflare-native serverless SQL is needed |
| Object Storage (optional)                  | Cloudflare R2                                                            | Managed service        | ⭐ Recommended when object storage is needed                   |
| Key-Value Storage (optional)               | Cloudflare KV                                                            | Managed service        | ⭐ Recommended for read-heavy eventually consistent workloads  |
| Postgres Pooling (optional, Workers)       | Cloudflare Hyperdrive                                                    | Managed service        | ⭐ Recommended bridge between Workers and Neon Postgres        |
| Bot Protection (optional)                  | Cloudflare Turnstile                                                     | Managed service        | ⭐ Recommended privacy-first CAPTCHA alternative               |
| Media & Video (optional)                   | Cloudflare Images & Stream                                               | Managed service        | ⭐ Recommended for edge image optimization and adaptive video  |
| AI Proxy (optional)                        | Cloudflare AI Gateway                                                    | Managed service        | ⭐ Recommended BFF/Worker LLM gateway, cache, and cost control |
| Email (optional)                           | Resend; Brevo, SMTP2GO, or Cloudflare Email                              | Managed service        | ⭐ Recommended when transactional/marketing email is needed    |
| Background jobs (optional)                 | Cloudflare Queues and Workflows; pg-boss with Postgres                   | ≥12.43 (`12.43.0`)     | ⭐ Recommended when work cannot finish inside the request      |
| Dates                                      | date-fns                                                                 | ≥4.1 (`4.4.0`)         | ✅ Core                                                        |
| Dates (tz)                                 | @date-fns/tz                                                             | 1.5.0                  | ✅ Core (when needed)                                          |
| Client State                               | Zustand                                                                  | ≥5.0 (`5.1.0`)         | ✅ Core                                                        |
| Server State                               | TanStack Query                                                           | ≥5.60 (`5.108.7`)      | ✅ Core                                                        |
| Rich Text                                  | Lexical                                                                  | 0.54.0                 | ✅ Core                                                        |
| Rich Text                                  | ProseMirror                                                              | state 1.4.4            | ⚠️ Secondary                                                   |
| Syntax                                     | Shiki                                                                    | 4.6.1                  | ✅ Core                                                        |
| Advanced capabilities                      | Markdown, tables, charts, diagrams, editor, terminal, collaboration, PDF | capability-gated       | ✅ Optional                                                    |
| i18n                                       | Format.js + react-intl                                                   | ≥12.0 (`12.2.3`)       | ✅ Core                                                        |
| Error Tracking                             | Sentry                                                                   | ≥11.0 (`11.27.0`)      | ⭐ Recommended when operated                                   |
| Tracing                                    | OpenTelemetry                                                            | API 1.10.0 / SDK 3.2.0 | ✅ Capability-gated                                            |
| Web Analytics (optional RUM)               | Cloudflare Web Analytics                                                 | Managed service        | ✅ Capability-gated lightweight Core Web Vitals telemetry      |
| Feature Flags                              | Statsig                                                                  | 3.33.9                 | ✅ Capability-gated                                            |
| Icons (default)                            | Lucide                                                                   | 1.90.0                 | ⭐ Default                                                     |
| Icons (alt)                                | Phosphor                                                                 | 2.1.10                 | ✅ Alternative                                                 |
| Icons (alt)                                | Tabler                                                                   | 3.57.0                 | ✅ Alternative                                                 |
| Icons (alt)                                | Iconoir                                                                  | ≥7.11 (`7.12.2`)       | ✅ Alternative                                                 |

## Detailed Specs

Each layer has its own document:

- [Architecture](architecture.md) — Mandatory principles
- [Frontend Core](core.md) — TypeScript, React, Routing
- [JavaScript and TypeScript Tooling](tooling.md) — pnpm, Node.js, Bun
- [Frontend Build & Test](build-and-test.md) — Vite-First Build Policy, Native-Speed Tooling Policy, Vitest, Quality
- [Production Reliability](reliability.md) — Definition of Done, E2E, accessibility, performance, release recovery
- [Security & Supply Chain](security.md) — Environment, supply chain, CSP, privacy
- [API Boundaries](api-boundaries.md) — fetch, runtime validation, cancellation, retry, MSW
- [UI](ui.md) — Base UI, Radix, React Aria, shadcn/ui, Floating UI, Embla, cmdk
- [Forms](forms.md) — React Hook Form + Zod
- [Data Access in TypeScript](data-access.md) — Prisma, in a TypeScript server or Worker
- [Authentication in TypeScript](auth.md) — Better Auth, in a TypeScript server or Worker
- [Managed Services](managed-services.md) — Neon, Cloudflare D1, Cloudflare R2, Cloudflare KV, and AI Gateway when those capabilities are required
- [Email](email.md) — Resend, Brevo, SMTP2GO, and Cloudflare Email Sending
- [Choose a Database](databases.md) — SQLite, Cloudflare D1, Postgres, small graphs, and DuckDB for analysis
- [Vector Search](vector-search.md) — pgvector, SQLite, Cloudflare Vectorize, and Qdrant
- [Queues and Background Jobs](messaging.md) — Cloudflare Queues, Workflows, and jobs in Postgres or SQLite
- [Styling](styling.md) — Tailwind, cn(), Motion
- [DESIGN.md Design Contract](design-system.md) — Optional visual intent and token source
- [State & Data](state-and-data.md) — Zustand + TanStack Query
- [Dates](dates.md) — date-fns + timezone handling
- [Content](content.md) — Lexical, ProseMirror, Shiki
- [Advanced Capabilities](advanced-capabilities.md) — Capability-gated technical and workbench surfaces
- [i18n](i18n.md) — Format.js + react-intl
- [Observability](observability.md) — Sentry, OTel, Statsig
- [Icons](icons.md) — Lucide, Phosphor, Tabler, Iconoir

## Production Reliability Contract

- CI is the authoritative merge gate; local hooks are fast feedback only.
- User-facing deployed applications test critical journeys against the production artifact.
- WCAG 2.2 AA is the accessibility target, with automation plus manual evaluation.
- Field targets are LCP ≤2.5 s, INP ≤200 ms, and CLS ≤0.1 at the 75th percentile.
- Networked products validate external data, cancel obsolete requests, and test degraded states.
- Browser/runtime support, preview smoke, release identity, rollout, and rollback are explicit.
- Sentry, OpenTelemetry, Statsig, Storybook, MSW, and similar tools are activated
  only when their product capability applies.

## Agent-Native Consumption Contract

- `stack.yaml` and its JSON Schema define the canonical machine-readable stack.
- `agent-contract.json` holds every rule as `required` or `default`. The project guide in `agents/`, `llms.txt`, and `llms-full.txt` are generated from it, `stack.yaml`, and `profiles/`.
- `core` applies to every project and is language-neutral. Each stack profile (`frontend` and `rust`) holds the technology baseline of one stack, and every UI profile extends `frontend`. Optional profiles activate only from explicit evidence.
- Consumers record profiles, permanent decisions, and expiring waivers in `blueprint.config.json`.
- The local checker reports file, package, script, and evidence conformance as JSON
  or Markdown without modifying the target project.
- The `apply-stack-blueprint` skill requires inspection, Impact Preflight,
  authorized changes, project verification, and a post-change conformance report.
- Golden scenarios detect profile-selection and capability-safety regressions.

See [Agent-Native Consumption](../guides/agent-consumption.md).

## Installation Policy (Official CLI-First + Impact Preflight)

- **Official CLI-First:** if an official CLI exists and official docs
  recommend it, agents MUST prefer that CLI over manual scaffolding.
- **Impact Preflight:** before running any official CLI, agents MUST
  evaluate:
  - files likely to be created or modified
  - overwrite risk
  - structural conflicts with current architecture rules
  - compatibility with current config/tooling scripts
- If impact is non-trivial or uncertain, agents MUST ask the developer
  for confirmation before running the CLI.
- Never manually recreate baseline setup that an official CLI already
  generates (example: shadcn/ui base setup).

## Banned Technologies

| Banned                      | Use Instead                                             |
| --------------------------- | ------------------------------------------------------- |
| `any` (type)                | `unknown` + type guards                                 |
| Redux                       | Zustand                                                 |
| MobX                        | Zustand                                                 |
| styled-components           | Tailwind CSS                                            |
| Emotion                     | Tailwind CSS                                            |
| Jest                        | Vitest                                                  |
| Moment.js                   | date-fns                                                |
| Day.js                      | date-fns                                                |
| Formik                      | React Hook Form + Zod                                   |
| Yup                         | Zod                                                     |
| Product UI class components | Function components; class Error Boundaries are allowed |
| CSS-in-JS (any)             | Tailwind CSS                                            |
| Deep relative imports       | Path aliases (@/\*)                                     |
| webpack                     | Vite (Rolldown/Oxc)                                     |
| Rspack / Rsbuild            | Vite (Rolldown/Oxc)                                     |
| Parcel                      | Vite (Rolldown/Oxc)                                     |
| Create React App            | `pnpm create vite`                                      |
| Next.js                     | Vite SPA or Vite-based SSR (React Router 8 framework)   |
