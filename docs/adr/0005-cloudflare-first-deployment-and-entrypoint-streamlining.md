---
title: "ADR-031: Cloudflare-First Deployment Policy and Entry-Point Streamlining (v3.4.0)"
version: "3.4.0"
updated: "2026-12-11"
tier: 3
---

# ADR-031: Cloudflare-First Deployment Policy and Entry-Point Streamlining

- **Status:** Accepted (`2026-12-11`)
- **Supersedes / Updates:** Extends [ADR-029](0003-cloudflare-2026-ecosystem-expansion.md)
  and [ADR-030](0004-vite-first-native-speed-tooling.md) within Blueprint `3.4.0`.

## Context

Workers Static Assets was already "the default for new Cloudflare projects", but
the entry points described deployment as optional and treated Cloudflare Pages
and Vercel as peers when a project did not name a provider. Separately, seven
agent entry points duplicated the same rules, and two of them (`.cursorrules`,
`.github/copilot-instructions.md`) are legacy surfaces: Cursor reads
`.cursor/rules/*.mdc` and `AGENTS.md`, Copilot reads `AGENTS.md`, and Claude
Code reads `CLAUDE.md`, which can import `AGENTS.md`.

## Decision

1. **Cloudflare-First Deployment Policy (mandatory, top priority).** Every web
   front-end deploys to Cloudflare Workers Static Assets with Wrangler by
   default, and adds `@cloudflare/vite-plugin` when a Worker runtime or bindings
   are needed. Cloudflare Pages is for existing projects only. Vercel, Netlify,
   or any other host is used only on explicit developer request or a recorded
   constraint that rules Cloudflare out. Workers-only extensions stay
   capability-gated.
2. **Entry points.** `AGENTS.md` is the canonical root entry point. `CLAUDE.md`
   becomes the one-line import `@AGENTS.md` (older Claude Code sessions keep
   working). `.cursorrules` and `.github/copilot-instructions.md` are removed.
   The generated Agent-Native Contract now covers four files: `AGENTS.md`,
   `.cursor/rules/frontend-stack-blueprint.mdc`, `llms.txt`, and `llms-full.txt`.
3. **CI and pins.** The integrity workflow runs on `pull_request` and manual
   `workflow_dispatch` only, cancels superseded runs, caches pnpm, and pins pnpm
   `12.29.0` and `@google/design.md` `0.5.0`. Dependabot runs monthly.

## Versioning

**MINOR (`3.4.0`).** The policy sharpens the deployment default and the entry-point
set changes, but no core technology is swapped or removed and no architecture
principle changes, so the MAJOR triggers do not apply. A project that already
complies with `3.3.0` stays compliant: consumers that import `CLAUDE.md` keep
working, and conformance profiles do not read the removed files.

## Consequences

- `scripts/check-blueprint.mjs` requires the "Cloudflare-First Deployment Policy"
  term in every generated entry point, requires `CLAUDE.md` to equal `@AGENTS.md`,
  and fails if a removed legacy file returns.
- `foundation.cloudflare-first` in `agent-contract.json` carries the rule to every
  generated entry point.
