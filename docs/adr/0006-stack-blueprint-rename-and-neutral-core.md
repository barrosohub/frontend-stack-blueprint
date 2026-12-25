---
title: "ADR-032: Stack Blueprint Rename and Language-Neutral Core (v4.0.0)"
version: "4.0.0"
updated: "2026-12-24"
tier: 3
---

# ADR-032: Stack Blueprint Rename and Language-Neutral Core

- **Status:** Accepted (`2026-12-24`)
- **Supersedes / Updates:** Updates the profile model of
  [ADR-026](../../rationale/why-agent-native-contracts.md). No technology decision
  changes.

## Context

The blueprint will also cover Rust backends, alone or in the same repository as a
React frontend. Two things blocked that. The name said "frontend", and the `core`
profile, which always applies, required React, Vite, and TypeScript, so a pure Rust
API could never conform.

## Decision

1. **Name.** The project becomes **Stack Blueprint** (`stack-blueprint`). The
   consumer skill becomes `apply-stack-blueprint` and the Cursor rule becomes
   `.cursor/rules/stack-blueprint.mdc`. Changelog, ADRs, and research keep the name
   used at the time.
2. **Neutral `core`.** `core` holds only rules that apply to any language, including
   `core.no-banned-packages`.
3. **Stack profiles.** `activation.mode` gains the value `stack`. The `frontend`
   profile takes over the former `core` requirements, and every UI profile extends it.
   `production-service` extends only `core`, because delivery evidence does not depend
   on the language.
4. **At least one stack.** The checker refuses a configuration that resolves to no
   stack profile. Otherwise a project that selects only `production-service` would
   silently lose its technology checks and still score 100%.
5. **Stable waivers.** Requirements moved from `core.*` to `frontend.*` list their
   previous ID in `former_ids`. Waivers that use the old ID keep working. A
   requirement ID, current or former, must be unique across profiles.
6. **Unchanged.** `stack.yaml` keeps its section names. Its `core` section describes
   frontend language and routing versions and is unrelated to the `core` profile.

## Versioning

**MAJOR (`4.0.0`).** Requirement IDs in reports change, some profile selections that
were valid now fail, and the skill and Cursor rule paths change.

## Consequences

- Consumers follow [Blueprint 3.4 → 4.0](../../guides/migration-paths.md#blueprint-34--40).
- Old GitHub links redirect after the repository rename, as long as no new repository
  takes the former name.
- Rust arrives as additive stack profiles in a later MINOR release, followed by React
  with Rust in one repository. **Updated 2026-12-24:** `4.1.0` is now the release that
  makes the blueprint easier for agents to use, so Rust moves to `4.2.0` and React with
  Rust to `4.3.0`.
