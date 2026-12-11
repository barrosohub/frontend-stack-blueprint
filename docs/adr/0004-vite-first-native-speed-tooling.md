---
title: "ADR-030: Vite-First Build Policy and Native-Speed Tooling (v3.3.0)"
version: "3.3.0"
updated: "2026-12-11"
tier: 3
---

# ADR-030: Vite-First Build Policy and Native-Speed Tooling

- **Status:** Accepted (`2026-12-11`)
- **Supersedes / Updates:** Reinforces [ADR-002](../../rationale/why-vite.md)
  ("Vite ≥8 for all projects") within Blueprint `3.3.0`.

## Context

ADR-002 already required Vite ≥8 for every project, and the `core` conformance
profile already fails without `vite >=8`. However, nothing stopped a project from
adding a second bundler (webpack, Rspack/Rsbuild, Parcel), a legacy scaffold
(Create React App), or a non-Vite meta-framework (Next.js with Turbopack or
webpack) alongside or instead of Vite. Agents could also propose those tools
because the entry points did not state an explicit priority.

By December 2026 the Vite toolchain is native-speed end to end: Vite `8.4.2`
bundles with Rolldown and transforms and minifies with Oxc (both Rust),
`@vitejs/plugin-react` `6.3.1` uses Oxc for Fast Refresh, Tailwind CSS 4 runs on
the Rust Oxide engine with Lightning CSS, and Vitest `5.1.2` shares the Vite
pipeline. The developer asked for Vite to be the absolute top priority and for
extreme build performance with Rust/native tooling, within the existing
stability bar.

## Decision

1. **Vite-First Build Policy (mandatory, top priority).** Vite ≥8 is the dev
   server, build tool, and plugin host for every web UI, desktop renderer, PWA,
   and Cloudflare frontend. Vitest is the mandatory unit and integration runner.
   New projects start from `pnpm create vite@9.4.0 <project> --template react-ts`.
2. **Bans.** `webpack`, `webpack-cli`, `webpack-dev-server`, `@rspack/core`,
   `@rspack/cli`, `@rsbuild/core`, `parcel`, `react-scripts`, and `next` are
   listed in `stack.yaml` `banned` and therefore fail `core.no-banned-packages`.
   An exception requires explicit developer approval recorded as a time-boxed
   waiver (owner, reason, expiry).
3. **SSR nuance.** SSR/SSG remains optional and must be Vite-based. React Router
   8 framework mode is the supported path; TanStack Start (GA `1.x`) and Void
   stay under evaluation; Astro (Vite-based) is not banned. Next.js is banned
   because it is a non-Vite meta-framework, not because SSR is disallowed.
4. **Native-Speed Tooling Policy.** Prefer GA tooling compiled to native code on
   the build and test critical path (Rolldown, Oxc, Lightning CSS, Tailwind
   Oxide, pnpm 12). Pre-1.0 or release-candidate tools (Oxfmt `0.82.0`, tsrs
   `7.1.0-rc.3`, Vite+ bundles of them) stay in
   [under-evaluation](../../backlog/under-evaluation.md) with explicit promotion
   criteria. Speed never bypasses the stability bar.
5. **Deprecated paths.** Do not install `@vitejs/plugin-react-oxc` (deprecated;
   superseded by `@vitejs/plugin-react` 6) and do not reintroduce esbuild as the
   Vite 8 minifier.

## Versioning

This is a **MINOR** release (`3.3.0`). It adds tooling policies and bans that
enforce the existing ADR-002 requirement. It does not swap a core technology,
remove an approved technology, or change an architecture principle, and a
project that already complies with `3.2.0` (Vite ≥8 with no other bundler) stays
compliant.

## Consequences

- Agents receive the policy through the generated Agent-Native Contract
  (`foundation.vite-first`, `foundation.native-speed`) in every entry point.
- `scripts/check-blueprint.mjs` enforces the canonical policy terms in every
  entry point, bans the new terms, and flags deprecated Vite plugin installs.
- `scripts/test-conformance.mjs` proves webpack and Next.js dependencies fail
  conformance, and the golden scenario `migrate-webpack-spa-to-vite` covers the
  migration path.
- Existing projects on webpack, Rspack, Parcel, CRA, or Next.js follow
  [guides/migration-paths.md](../../guides/migration-paths.md) or record a waiver.
