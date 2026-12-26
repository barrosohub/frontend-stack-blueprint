---
title: "Tooling and Data Evaluation Protocol"
version: "2.0.0"
updated: "2026-11-28"
tier: 3
---

# Tooling and Data Evaluation Protocol

> **Updated by [ADR-042](../adr/0016-oxlint-default-linter.md):** Oxlint is the default linter since 4.4.0. The text below is
> the original protocol.

## Decision and scope

The candidates below are **under evaluation**, not approved dependencies or
defaults. Keep TypeScript, pnpm, Vite, Vitest, ESLint, Prettier, TanStack
Query, Zustand, and the existing reliability gates. Do not automatically
install candidates in consuming projects or change hosting as a result of this
document. This record provides a reproducible evaluation plan; it reports no
blueprint benchmark or production trial.

Sources were consulted on 2026-11-10. Candidate state on that date, as stated by
the cited official sources:

| Candidate        | State on 2026-11-10                                                                                                         |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------- |
| tsrs             | Experimental (no stable release number published); aims for 100% conformance with TypeScript 7.1                            |
| Oxlint and Oxfmt | Oxfmt 0.73 (pre-1.0); Oxlint version not stated in the cited sources; tsrs-powered type-aware linting announced as upcoming |
| Vite+            | 1.2                                                                                                                         |
| fate             | Version not stated in the cited sources; record it when the evaluation starts                                               |
| Void             | 1.5; SDK, CLI and self-hostable platform open source                                                                        |

The blueprint pins `typescript` 7.0.2 in `stack.yaml`. Re-check every version
against its official source when an evaluation starts; do not reuse this table
as current state.

## Sequence and dependencies

[ROADMAP](../../backlog/ROADMAP.md) principle 4 limits the blueprint to one
promotion decision at a time. The candidates overlap, so evaluate them in this
order instead of as independent tracks:

1. **tsrs** — evaluate in isolation first. It has no dependency on the other
   candidates, and Oxlint's type-aware rules are expected to build on it.
2. **Oxlint and Oxfmt** — compare together with the existing **Biome** entry,
   since both target the same "replace ESLint + Prettier" decision. Record one
   lint/format decision covering both alternatives.
3. **Vite+** — evaluate only after the Oxlint and Oxfmt result is recorded,
   because Vite+ bundles Oxlint, Oxfmt and a type-checking backend; its
   lint and format behavior cannot be judged before that baseline exists.
   See the dated Vite+ follow-up below for the current backend.
4. **fate** and **Void** — evaluate only when a consuming project presents a
   concrete use case (normalized server-state needs beyond TanStack Query, or a
   full-stack requirement). Without one, they stay in watching status.

Earlier results feed later steps; a later evaluation must not reach a promotion
decision that depends on an unfinished earlier one.

## Candidate questions and promotion gates

| Candidate        | Intended benefit                                 | Evidence required before promotion                                                                                                                                                                                                                             |
| ---------------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| tsrs             | Faster TypeScript checking and reduced memory    | Diagnostic parity against the project's pinned TypeScript version and the TypeScript version tsrs targets; project references, strict flags, declaration files, supported OS/architectures, and editor behavior. Official documentation marks it experimental. |
| Oxlint and Oxfmt | Faster linting and formatting                    | Inventory every enabled ESLint, TypeScript, React, accessibility, import, and project-specific rule; test parity, plugins, fix behavior, file formats, editor and CI integration; review formatting churn.                                                     |
| Vite+            | Unified toolchain and command experience         | Test coexistence with pnpm, existing Vite plugins, lockfile, scripts, CI, debugging, deployment targets, reproducibility, upgrades and exit path. Verify which type checker and checks actually run.                                                           |
| fate             | Composed data requirements and normalized cache  | Exercise existing REST/OpenAPI contracts and any server adapters needed; test identity, cache consistency, pagination, invalidation, optimistic updates, errors, permissions, offline behavior, integration cost and observability.                            |
| Void             | Vite-based full-stack development and deployment | Demonstrate a concrete full-stack requirement; evaluate server boundaries, SSR, runtime compatibility, provider-specific integrations, hosting portability, security, rollback, operations and migration away.                                                 |

For all candidates assess maintenance, licensing, security, release stability,
accessibility impact, documentation quality, agent reliability, team learning,
and operational cost. Compare with the existing solution and document a
decision with evidence. A benchmark alone cannot authorize a default change.

## Reproducible experiment

1. Select at least one representative small project and one larger project or
   fixture, including existing TS/TSX, strict settings, tests, a realistic
   dependency graph, and the applicable browser and deployment targets. Keep
   real data and secrets out of fixtures and reports.
2. Record source revision, pinned versions, OS, CPU, RAM, Node and pnpm versions,
   configuration, lockfile, commands, worker counts and environment. Compare
   equivalent coverage and settings; separate installation and cache setup.
3. Measure cold and warm installation where relevant, clean and incremental
   typecheck, lint, format check, unit tests, build, and representative agent
   feedback loops. Record elapsed time and peak memory. Run repeated trials,
   report sample count, median and spread, and identify cache state and hardware.
4. Compare diagnostics, exit codes and coverage, including intentionally invalid
   samples. Investigate missing or extra findings and categorize version or
   configuration differences. For formatters, inspect the diff and idempotence.
5. Run the existing full CI gate and any applicable E2E, accessibility, API,
   security and production-build checks. Include migration, rollback and
   dependency-removal costs. Record limitations and unresolved differences.
6. Document the evidence and decision in this research record, and the revisit
   trigger in the Revisit trigger column of the
   [evaluation backlog](../../backlog/under-evaluation.md). A default change
   requires the repository's normal decision, versioning, migration,
   machine-contract and agent-entry-point workflow.

For tsrs specifically, run it as an additional, non-authoritative check during
evaluation. On 2026-11-10 tsrs targets TypeScript 7.1 while the blueprint pins
`typescript` 7.0.2. Compare tsrs diagnostics against both the pinned `tsc` and a
`tsc` of the TypeScript version tsrs targets; attribute differences that also
appear between the two `tsc` versions to the version gap (step 4), not to tsrs.
Retain the existing TypeScript check as the merge gate until parity and the
normal approval process justify a change. Vendor benchmarks are
directional, not a substitute for these measurements.

For fate, compare the same UI and API scenarios with TanStack Query. Measure
network requests and transferred bytes as well as implementation complexity;
test that updates to shared entities, permissions and list membership remain
correct. GraphQL is not a prerequisite in the product's design, but compatibility
with a specific existing REST backend must be proven, including any server-side
integration or adapter required.

## Vite+ follow-up — 2026-11-28

**Status: under evaluation, not approved for installation or default adoption.**
The upstream [Vite+ v1.8.0 release](https://github.com/voidzero-dev/vite-plus/releases/tag/v1.8.0)
was the latest stable release observed on this date. It is a MIT-licensed
developer toolchain, not an application framework or a deployment requirement.
This is a source review, not a measured performance or migration result.

### Bundled toolchain and version gaps

| Component | Upstream release snapshot (Vite+ 1.8.0) | Evaluation concern                                                                       |
| --------- | --------------------------------------- | ---------------------------------------------------------------------------------------- |
| Vite      | 8.3.8                                   | Test plugins, aliases, assets and build output                                           |
| Rolldown  | 1.2.19                                  | Test production-bundle and sourcemap behavior                                            |
| Vitest    | 5.1.1                                   | Major version above the blueprint's Vitest 4 baseline; prove existing tests and coverage |
| Oxlint    | 1.94.0                                  | Rule, plugin and accessibility parity                                                    |
| Oxfmt     | 0.79.0                                  | Pre-1.0; compare formatting, editor integration and churn                                |
| tsrs      | 7.1.0-beta.tsrs4                        | Beta compiler backend, different TypeScript version from pinned 7.0.2                    |
| tsdown    | 0.23.4                                  | Only relevant to library/package builds; pre-1.0                                         |
| oxc-node  | 1.0.2                                   | Test TS script execution and Node behavior if required                                   |

The upstream release says the legacy oxlint-tsgolint backend is no longer
tracked by Vite+; the current [check guide](https://viteplus.dev/guide/check)
describes the tsrs/tsrs-lint type-checking path. A green single-command check
does not establish parity with the pinned independent TypeScript checker.
Keep authoritative existing checks until the independent evaluation passes.

### Command boundaries

| Existing tool or workflow                  | Vite+ command            | Boundary                                                              |
| ------------------------------------------ | ------------------------ | --------------------------------------------------------------------- |
| Node and package-manager selection         | `vp env`                 | Optional; keep the project-pinned Node and pnpm versions              |
| Local dependency binary / transient binary | `vp exec` / `vpx`        | Transient calls require explicit package/version and Impact Preflight |
| TypeScript script                          | `vp node`                | Verify script semantics, loader behavior and exit codes               |
| Vite development/build                     | `vp dev` / `vp build`    | Not a universal Webpack replacement                                   |
| ESLint / Prettier                          | `vp lint` / `vp fmt`     | Prove rules and formatting parity, not just a faster run              |
| Typecheck + lint + format                  | `vp check`               | Keep independent pinned `tsc` until diagnostics match                 |
| Vitest/Jest migration                      | `vp test`                | Do not assume Jest compatibility or Vitest-major parity               |
| Library bundling                           | `vp pack`                | Only for applicable library targets                                   |
| Workspace scripts and caching              | `vp run`                 | Compare dependency scheduling, cache keys and invalidation            |
| Local commit feedback                      | `vp hooks` / `vp staged` | Optional; protected CI remains authoritative                          |

### Isolated adoption experiment

1. Start from a clean, authorized temporary branch or disposable fixture with a
   recorded baseline SHA. Use a representative existing React/Vite project and a
   monorepo fixture. Do not migrate production projects or install global Node
   shims just to evaluate the candidate.
2. Record exact Vite+, Node, pnpm and bundled tool versions; use a frozen
   project lockfile and the project-local CLI where possible. The upstream
   [migration rules](https://viteplus.dev/guide/migrate-rules) rewrite
   manifests, imports, package scripts, package-manager configuration, and
   potentially CI/agent files. Review the official rules and expected changes
   before running the CLI; inspect the full diff afterward. Keep existing
   human-authored instructions, profiles and secrets outside migration input.
3. Run `vp check`, `vp test`, and `vp build` as additional experimental
   checks. Compare their result with pinned TypeScript, ESLint, Prettier,
   Vitest, production build and complete blueprint CI from the same fixture.
   Deliberately include ordinary invalid types, lint, and formatting cases
   to confirm both checks detect expected diagnostics. Do not weaken any
   gate to obtain a green experiment. Never use unsafe autofix by default.
4. Benchmark repeated equivalent cold and warm commands; report median,
   spread, peak memory, cache state and machine/runtime context. Include
   workspace filters, task invalidation, editor/debug integration, Windows,
   macOS and Linux support. Verify exact local and CI entry points; the
   upstream [CI guide](https://viteplus.dev/guide/ci) calls for a pinned
   setup action, not the moving v1 tag.
5. Exercise existing browser E2E and WCAG/accessibility gates, network-contract
   tests, public-source-map policy and applicable deployment builds (including
   Workers, when required). Vite+ does not substitute for Playwright, axe,
   MSW, supply-chain scanning, or a deployment/rollback gate.
6. Verify independent exit: restore the original manifests, configuration
   and lockfile from the baseline, reinstall with pnpm, and prove the
   canonical checks still pass. A successful experiment may justify an
   opt-in profile only through the blueprint's normal decision process.
   No automatic promotion on release announcements or vendor benchmarks.

Prioritize this experiment after the independent typechecker and lint/format
evidence. The reason to revisit is a simpler developer and agent feedback loop,
not an automatic change of the stack.

## Agent feedback-loop evaluation

Using the same set of tasks, prompts, repository snapshot, agent settings and
validation commands, compare task completion, correctness, total elapsed time,
number of tool calls, recovery from errors and human intervention. Include
co-located feature changes and changes spanning shared boundaries. Repeat across
multiple tasks and runs; label any model-dependent result and do not generalize
from a single demonstration. Never trade away the authoritative quality gates
for faster feedback.

## Sources

Initial sources consulted on 2026-11-10. Vite+ follow-up sources consulted on
2026-11-28 and linked in the dated section above.

- [Oxc: tsrs type checker](https://oxc.rs/docs/guide/usage/typechecker.html)
- [VoidZero: Tales from the Void, October 2026 Recap (2026-11-05)](https://voidzero.dev/posts/whats-new-oct-2026)
- [Vite+: check](https://viteplus.dev/guide/check)
- [fate: design rationale](https://fate.technology/guide/why-fate)
- [Void: framework and platform](https://void.cloud/guide/)
- [Vite: features](https://vite.dev/guide/features)
