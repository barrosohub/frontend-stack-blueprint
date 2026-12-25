# ADR-034: ESLint Preset and Installable Skill

- **Status:** Accepted
- **Date:** 2026-12-24
- **Related:** Builds on ADR-033 (rule levels and `verified_by`).

## Context

- The conformance checker reads `package.json` and file names, not source code. The
  contract marked the no-`any` and alias-import rules as verified by ESLint, but the
  blueprint shipped no configuration that rejects deep imports.
- `apply-stack-blueprint` told agents to read `stack.yaml`, `agent-contract.json`, and
  `profiles/`. Those files do not exist after the skill is installed in another project.
- Skill installers also offered `blueprint-maintenance`, which only makes sense here.

## Decision

1. **Preset in this package.** `stack-blueprint/eslint` is a flat config with four
   rules: deep relative imports, banned packages, class components, and raw client
   environment variables. The ban list is read from `stack.yaml`.
2. **Own rule names.** The preset does not configure `no-restricted-imports` or
   `no-restricted-syntax`. In a flat config the last definition of a rule replaces the
   earlier one, so the preset or the project would silently lose its patterns.
3. **Only what a linter can prove.** Feature folders and logic in hooks stay as review
   rules. The no-`any` rule stays in `typescript-eslint`.
4. **Self-contained skill.** The generator writes a copy of the project guide to the
   skill's `references/` folder, and the skill runs the checker with `npx`.
5. **Maintenance skill marked as internal** with `metadata.internal: true`, which hides
   it from `npx skills`.

## Versioning

**MINOR (`4.1.0`).** The preset is opt-in, and the checker does not require it.

## Consequences

- Projects install the preset from a Git tag until the package is published on npm.
- A new entry with `packages` in the ban list of `stack.yaml` also becomes a lint error.
- The generated guide exists twice. `pnpm check` fails when either copy is stale.
