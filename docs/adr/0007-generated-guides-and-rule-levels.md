---
title: "ADR-033: Generated Agent Guides and Rule Levels (v4.1.0)"
version: "4.1.0"
updated: "2026-12-24"
tier: 3
---

# ADR-033: Generated Agent Guides and Rule Levels

- **Status:** Accepted (`2026-12-24`)
- **Supersedes / Updates:** Replaces the entry-point set of
  [ADR-031](0005-cloudflare-first-deployment-and-entrypoint-streamlining.md). The
  Vite-First and Cloudflare-First policies do not change.

## Context

A review of the repository and of its four known consumers found three problems:

- The root `AGENTS.md` served two readers. Agents that maintain this repository were
  told to build a React application, and projects that imported the file received this
  repository's issue tracker and file paths.
- `AGENTS.md`, the Cursor rule, `llms.txt`, and `llms-full.txt` repeated the same
  rules by hand. Only 37 lines of each were generated, and none of the four consumers
  used any of these files.
- Almost every rule said "ALWAYS" or "NEVER". Five of the six waivers in one consumer
  were deliberate choices, so the wording did not separate obligations from preferences.

## Decision

1. **One source.** `agent-contract.json` holds every rule, `stack.yaml` every version
   and ban, and `profiles/` every profile. `agents/<stack>.md`, `llms.txt`, and
   `llms-full.txt` are generated from them completely.
2. **One reader per file.** `agents/frontend.md` is for projects that use the
   blueprint. The root `AGENTS.md`, which `CLAUDE.md` imports, is only for maintainers.
3. **Rule levels.** A `required` rule protects correctness, security, accessibility, or
   the build and deployment policies. A `default` rule is the choice for new projects.
   An existing project keeps a different choice that works and records a decision.
4. **No Cursor-specific file.** `.cursor/rules/stack-blueprint.mdc` is removed. Cursor
   reads `AGENTS.md`, and the file was loaded while maintaining this repository, with
   rules meant for other projects.
5. **Version drift fails the check.** `pnpm check` compares versions in `stack/`,
   `targets/`, `guides/`, and `templates/` with `stack.yaml`.

## Versioning

**MINOR (`4.1.0`).** No default technology changes and no project that conforms to
`4.0.0` stops conforming because of this decision. Some rules move from "always" to
"default", which asks for less.

## Consequences

- A project that imports the root `AGENTS.md` must import `agents/frontend.md` instead.
- A new stack adds rules to the contract and gets its own guide.
