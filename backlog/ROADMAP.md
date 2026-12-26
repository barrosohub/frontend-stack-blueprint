---
title: "Roadmap"
version: "4.5.1"
updated: "2026-12-26"
tier: 4
---

# Roadmap

The [manifesto](../MANIFESTO.md) decides what comes first.

## Current: v4.5.1 (2026-12-26)

- [x] **Review of the templates for jobs, databases, and vector search:** lost messages, attempts without a limit, connections that nobody checked, and wrong answers for small customers, corrected with a test for each one

## Previous: v4.5.0 (2026-12-26)

- [x] **Choose a database (`ADR-048`):** [a guide](../stack/databases.md) for SQLite, D1, and Postgres, small graphs in tables, and DuckDB for analysis only, with tested templates for [SQLite](../templates/rust-sqlite.md) and [its jobs](../templates/rust-sqlite-jobs.md)
- [x] **Vector search (`ADR-049`):** [a guide](../stack/vector-search.md) that starts from the need, and tested templates for [pgvector](../templates/rust-vector-search.md) and [Qdrant](../templates/rust-qdrant.md)

## Previous: v4.4.1 (2026-12-26)

- [x] **Audit:** outdated facts, steps that did not work, and pages that assumed a frontend, corrected in the whole repository
- [x] **Safer minimum versions:** the checker rejects versions of Vite, Zod, Tauri, and Wrangler with a known security flaw
- [x] **Post-quantum key exchange (`ADR-047`):** in the Rust templates and the [security page](../stack/security.md#post-quantum-key-exchange)

## Previous: v4.4.0 (2026-12-25)

- [x] **Queues and background jobs (`ADR-046`):** [a guide](../stack/messaging.md) that starts from the need, and tested templates for Cloudflare Queues and Workflows, [Rust](../templates/rust-jobs.md), and [TypeScript](../templates/postgres-jobs.md)
- [x] **MCP server in Rust:** a tested [template](../templates/rust-mcp.md)
- [x] **Cost and stack choice (`ADR-043`, `ADR-044`):** the lowest total cost as a criterion, and Rust first for new backends
- [x] **Oxlint (`ADR-042`):** the default linter, with ESLint as the alternative
- [x] **Security of the pipeline (`ADR-041`, `ADR-045`):** Betterleaks, SkillSpector, and Semgrep without CodeQL
- [x] **Email providers (`ADR-040`):** Resend, Brevo, SMTP2GO, and Cloudflare Email Sending

## Previous: v4.3.0 (2026-12-25)

- [x] **React and Rust in one repository (`ADR-039`):** `apps/web` and `apps/api`, a committed OpenAPI contract, and generated Zod schemas, checked in CI
- [x] **Conventional Commits:** required by a Git hook and in CI

## Previous: v4.2.0 (2026-12-25)

- [x] **Rust backend (`ADR-035`):** profiles, a checker that reads Cargo projects, a guide, documentation, and templates that CI compiles and runs
- [x] **Security review (`ADR-036`):** a pinned external skill, a threat model, and an optional review of each pull request
- [x] **Loading skeletons:** a required rule with a tested template
- [x] **Golden Rust scenarios in real agents:** [results](../evals/README.md#results) for Claude Code and Antigravity; Hermes, Codex, and opencode are pending

## Previous: v4.1.0 (2026-12-25)

- [x] **Checker without a clone:** `npx`, evidence separated from executed checks, permanent decisions, and monorepos
- [x] **Generated guides (`ADR-033`):** one guide for projects, apart from the maintainer guide, with required and default rules
- [x] **ESLint preset and installable skill (`ADR-034`)**
- [x] **Golden scenarios in real agents:** [results](../evals/README.md#results) for Claude Code and Antigravity; the score of Hermes was withdrawn on 2026-12-25

## Previous: v4.0.0 (2026-12-24)

- [x] **Stack Blueprint rename (`ADR-032`):** new project, skill, and Cursor rule names
- [x] **Language-neutral `core`:** the React and Vite baseline moved to the `frontend` stack profile; former requirement IDs keep working in waivers
- [x] **Templates that pass their own gates:** `pnpm test:templates` in CI, `tsc -b`, and replacements for deprecated packages

## Previous: v3.4.0 (2026-12-11)

- [x] **Cloudflare-First Deployment Policy (`ADR-031`):** Cloudflare Workers Static Assets (+ `@cloudflare/vite-plugin` for Worker runtimes) is the mandatory #1 web deployment target; Pages for existing projects only, Vercel/Netlify only on explicit request or recorded Cloudflare non-fit
- [x] **Entry-point streamlining:** `AGENTS.md` canonical, `CLAUDE.md` is a one-line `@AGENTS.md` import, `.cursorrules` and `.github/copilot-instructions.md` removed (four generated entry points)
- [x] **CI and pins:** integrity workflow on PR + manual only with concurrency and pnpm cache, pnpm `12.29.0`, `@google/design.md` `0.5.0`, monthly Dependabot

## Previous: v3.3.0 (2026-12-11)

- [x] **Vite-First Build Policy (`ADR-030`):** Vite ≥8 (Rolldown + Oxc) + Vitest is the mandatory, top-priority build foundation; webpack, Rspack/Rsbuild, Parcel, Create React App, and Next.js are banned without a time-boxed waiver
- [x] **Native-Speed Tooling Policy:** GA Rust/native tooling preferred on the build and test critical path; pre-1.0 tools gated in under-evaluation
- [x] **Version audit:** stable patch refreshes, `package-versions.md` drift fixed, and a tracked [2027 horizon](under-evaluation.md#2027-horizon)

## Previous: v3.2.0 (2026-12-06)

- [x] **Icon library option:** Added **Iconoir** (`iconoir-react` `7.12.2`, MIT, 1,383 icons / 1,671 SVGs including solid variants) as an approved alternative icon library alongside Phosphor and Tabler (Lucide stays default)

## Previous: v3.1.0 (2026-12-06)

- [x] **Cloudflare 2026 GA portfolio (`ADR-029`)** (Hyperdrive, Turnstile, Images & Stream, AI Gateway, Web Analytics, `@cloudflare/vite-plugin@^1.72.0`, Worker Previews + Access, and Workers Observability / Traces)
- [x] **Workers runtime capability catalog** (`targets/cloudflare-platform-capabilities.md` for DO SQLite, Queues, Workflows, Workers AI, Vectorize, AI Search, Realtime, Browser Run, and Containers & Sandboxes)
- [x] **Profile & eval gate** (`profiles/cloudflare-worker-app.json` + golden scenario `cloudflare-static-spa-with-form`)

## Previous: v3.0.0 (2026-12-06)

- [x] **Runtime & toolchain GA refresh** (`Node.js 26 LTS`, `pnpm ≥12`, `Vitest ≥5.0.5`, `MSW ≥3`, `Motion ≥15`, `Storybook ≥11`, `React ≥19.2.9` security floor)
- [x] **Template & DX fixes** (Zod 4 schemas, ESLint `defineConfig`, Vitest 5 `tsconfigPaths`, `React.JSX.Element` return types, `templates/wrangler.jsonc.md`)
- [x] **Hardened conformance & schemas** (glob matching, `min_version` checks, `stack.yaml`-driven banned-package detection, `tauri-app` & `design-system` profiles)

## Previous: v2.0.0 (2026-07-30)

The blueprint baseline now targets TypeScript 7, React 19.2.8, Vite 8,
Vitest 4, Node.js 24 LTS, pnpm 11, React Router 8, Prisma 7, ESLint 10,
Tailwind CSS 4.3, and current production-test tooling.
Zustand remains the primary client state manager. TanStack Store reaching
v1 will trigger an evidence-based review, not an automatic replacement.
Official CLI-First and Impact Preflight are now mandatory governance rules.
Better Auth is now the recommended optional authentication layer.
Data access defaults now cover Prisma for optional ORM-backed server-side access.
Managed services defaults now cover Neon Postgres, Cloudflare D1, Cloudflare R2, Cloudflare KV, and Resend.
pnpm is now the priority package manager, Bun is the alternative runtime,
and Workers Static Assets is the default for new Cloudflare projects;
Cloudflare Pages and Vercel remain supported alternatives.
Drizzle ORM remains under evaluation until it reaches v1 GA.
Advanced technical surfaces now have capability-gated defaults for Markdown,
tables, charts, diagrams, code editing, terminal UI/PTY hosting,
collaboration, and PDF viewing. The Electron target now defines a hardened
process, IPC, packaging, and release boundary. Blueprint drift is checked in CI.
The provisional DESIGN.md Design Contract now provides an opt-in, agent-readable
source of visual intent and design tokens, with a pinned pre-1.0 CLI, Tailwind 4
export, template, and drift validation guidance.

Production Reliability now defines when the approved stack is ready to ship:
protected deterministic CI, Playwright critical journeys, WCAG 2.2 AA evaluation,
field and lab performance budgets, typed environment and API boundaries, MSW
network scenarios, explicit browser support, supply-chain controls, preview smoke,
release identity, rollout, and rollback. Observability and component-platform
tooling are capability-gated instead of blanket project-init dependencies.

Agent-Native Consumption now adds validated machine contracts, composable project
profiles, a consumer skill, generated entry-point parity, local conformance reports,
and golden agent scenarios while preserving the repository as contextual guidance
rather than executable application boilerplate.

## Planned

### Next — Go

- [ ] Go as the second language for a backend, after Rust and before Python: first the ADR and the rule for choosing it, then profiles, checker support, a guide, and tested templates

### v4.6.0 — Python Stack

- [x] Foundation (`ADR-038`): uv, Ruff, and ty for [tooling](../rationale/why-astral-python-tooling.md); FastAPI, Litestar, and Django Ninja for [APIs](../rationale/why-fastapi.md)
- [ ] Profiles, checker support, a guide, and tested templates for Python, before any [Python agent framework](../docs/research/2026-12-vector-and-agent-candidates.md#python-for-later)

### v4.7.0 — AI Agents

- [ ] One default and at most two alternatives for Python, and guidance for Rust and TypeScript, chosen with the [agent framework criteria](../docs/research/2026-12-vector-and-agent-candidates.md#what-an-agent-framework-must-prove)
- [ ] A rule for when a project needs a framework and when a model SDK is enough

### Later — Extended Targets

- [ ] Mobile WebView target documentation
- [ ] React Native / Expo evaluation
- [ ] Capacitor evaluation

### Continuous Maintenance

- [ ] Add field evidence and migration guidance as browser/runtime support changes
- [x] Re-verify pinned GitHub Actions and reliability package versions quarterly (`2026-12-06`; next check Q1 2027)
- [ ] Expand provider-specific preview, rollout, and rollback examples

### Future evidence gates

- [ ] Re-evaluate Zustand against TanStack Store after v1 GA and migration evidence
- [ ] Make React Compiler default only after compatibility and performance validation
- [ ] Replace Oxlint + Prettier with Biome only after rule-parity validation
- [ ] Add TanStack Start only for a proven full-stack use case
- [ ] Replace date-fns with Temporal only when it is Baseline Widely Available
- [ ] Evaluate tsrs, Oxfmt (with Biome), Vite+, fate, and Void in the
      order and with the gates set by the
      [tooling and data evaluation protocol](../docs/research/2026-11-tooling-and-data-evaluation.md)

### 2027 Horizon

- [ ] Adopt Vite 9 after GA, fixture migration, and plugin support (allow-list `server.fs` default)
- [x] Oxlint as the default linter, after a recorded parity run ([ADR-042](../docs/adr/0016-oxlint-default-linter.md))
- [ ] Promote Oxfmt or Vite+ only after Oxfmt 1.0 and a recorded parity run
- [ ] Move TypeScript to 7.1, already GA, after the templates pass with it; then compare tsrs
- [ ] Keep Node.js 26 LTS as default until Node.js 27 enters Active LTS (expected October 2027)
- [ ] Track criteria in [under-evaluation](under-evaluation.md#2027-horizon)

## Principles for Evolution

1. **Conservative updates** — Don't chase trends. Wait for stability.
2. **Semantic versioning** — [One table](../.github/CONTRIBUTING.md#versions) says the version of each change.
3. **Evidence-based** — Each addition answers the [same questions](../.github/CONTRIBUTING.md#adding-or-replacing-a-technology).
4. **Lowest total cost** — Start at zero, and state the cost of each recommendation ([guide](../guides/cost.md)).
5. **One at a time** — Reach one promotion decision at a time. Overlapping
   candidates may be watched together, but are evaluated in a documented
   sequence (see the
   [tooling and data evaluation protocol](../docs/research/2026-11-tooling-and-data-evaluation.md#sequence-and-dependencies)).
