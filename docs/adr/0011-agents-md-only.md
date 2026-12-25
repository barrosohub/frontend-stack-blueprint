---
title: "ADR-037: AGENTS.md as the Only Root Entry Point"
version: "4.2.0"
updated: "2026-12-25"
tier: 3
---

# ADR-037: AGENTS.md as the Only Root Entry Point

- **Status:** Accepted (`2026-12-25`)
- **Supersedes:** The `CLAUDE.md` import in decision 2 of
  [ADR-031](0005-cloudflare-first-deployment-and-entrypoint-streamlining.md). The rest of
  ADR-031 stays in force.

## Context

ADR-031 kept `CLAUDE.md` as a one-line import of `AGENTS.md`, because Claude Code read only
`CLAUDE.md`. Since v2.1.277, Claude Code
[reads `AGENTS.md` directly](https://code.claude.com/docs/en/memory). By default it does so
only when there is no `CLAUDE.md` in the working directory or above it.

## Decision

1. Remove `CLAUDE.md`. `AGENTS.md` is the only root entry point of this repository.
2. Recommend `AGENTS.md` to projects that use the blueprint. A project that keeps its own
   `CLAUDE.md` adds the line `@AGENTS.md` to it.

## Consequences

- `scripts/check-blueprint.mjs` fails if `CLAUDE.md` returns, because it would hide
  `AGENTS.md` from Claude Code.
- Maintainers need Claude Code v2.1.277 or later. An older version, or a session with
  **Project instructions** set to `claude-md`, does not load the maintainer guide.
- Projects that use the blueprint do not have to change anything. The conformance checker
  does not read either file.
