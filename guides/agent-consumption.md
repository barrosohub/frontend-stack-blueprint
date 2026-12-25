---
title: "Agent-Native Consumption"
version: "4.0.0"
updated: "2026-12-24"
tier: 2
---

# Agent-Native Consumption

This repository is a contextual specification, not application boilerplate. Its
agent-native layer makes interpretation reproducible without turning the blueprint
into a project generator.

## Contract Layers

1. `stack.yaml` is the version and technology source of truth and validates against
   `schemas/stack.schema.json`.
2. `agent-contract.json` contains the compact execution and safety rules shared by
   all generated agent files, each marked `required` or `default`.
3. `profiles/*.json` declares evidence expected from different project shapes.
4. A consuming repository records selected profiles and exceptions in
   `blueprint.config.json`.
5. `scripts/check-project-conformance.mjs` compares the selected profiles with
   repository evidence and returns Markdown or JSON.
6. `evals/scenarios.json` measures whether an agent selects profiles and checks
   conservatively.

## Apply to a Repository

Copy and customize the example configuration:

```sh
cp <blueprint>/blueprint.config.example.json <project>/blueprint.config.json
```

Select only profiles supported by product requirements or repository evidence
(`core` is inherited automatically, and every UI profile inherits the `frontend`
stack profile; optional profiles include `browser-app`, `networked-app`, `production-service`, `component-platform`, `cloudflare-worker-app`,
`electron-app`, `pwa`, `tauri-app`, and `design-system`). Then run:

```sh
npx --yes github:barrosohub/stack-blueprint check --project <project>
```

No clone is needed. Pin a release tag or a commit in CI, for example
`github:barrosohub/stack-blueprint#<tag>`, so a blueprint update cannot change your
result without a review.

The report keeps two things apart:

- **Evidence score:** the expected files, versions, and scripts exist. It does not
  prove that they work. A script that only prints or returns success (`echo ok`,
  `true`) counts as missing.
- **Executed checks:** with `--run`, the checker also runs the project's own
  `typecheck`, `lint`, `test:unit`, and `build` scripts, and fails if one fails. It
  never runs `deploy`, `preview`, or browser tests.

Use `--run` only on projects you trust, because it executes their code.

For automation, use `--format json`. Exit code `0` means all error-severity
requirements pass or have a decision or an active waiver, and that every executed
check passed; `1` means conformance failed; `2`
means the checker could not run, for example because the configuration targets
another major version or resolves to no stack profile.

The checker validates the consuming `blueprint.config.json` against its JSON
Schema before honoring profiles or waivers, supports same-major backward-compatible
`blueprint_version` checks (`version_notice` on minor/patch drift), enforces
`core.no-banned-packages` directly from `stack.yaml`, verifies declared `min_version`
semver floors across dependencies, and supports `*`/`**` globs, non-empty regular
file checks, content sentinels, and exact match counts when presence alone would
be ambiguous.

## Code Rules

The checker reads manifests and file names, not source code. The
[ESLint template](../templates/eslint.config.md) covers the rules that a linter can
prove, through `typescript-eslint` and the `stack-blueprint/eslint` preset. Rules marked
`review` in `agent-contract.json` still need a reviewer.

## Monorepos

Point `--project` at the package, such as `apps/web`. The lockfile, CI workflow, and
runbooks may live in the workspace root, which is the nearest parent directory with a
`pnpm-workspace.yaml` or a `workspaces` field in `package.json`.

## Decisions

A decision is a permanent, deliberate difference, such as using another test runner.
It has the requirement ID, a reason, an accountable owner, and the date it was made,
and it never expires:

```json
{
  "decisions": [
    {
      "id": "frontend.vitest",
      "reason": "Unit tests run on node --test; no component needs a DOM.",
      "owner": "web-team",
      "decided": "2026-12-24"
    }
  ]
}
```

Reports count decisions separately, so they stay visible. `core.no-banned-packages`
does not accept decisions, only expiring waivers. A requirement cannot have both.

## Waivers

Waivers are for debt the project intends to pay, not deletion of requirements. Each waiver must name
the exact requirement ID and include a reason, accountable owner, and ISO date.
Expired waivers fail again automatically. When a requirement is renamed, waivers
that use its former ID keep working. Never include credentials, tokens, user
data, or other secrets in a waiver or report.

## Agent Workflow

When the client supports skills, install the consumer skill in the project:

```sh
npx skills add barrosohub/stack-blueprint --skill apply-stack-blueprint
```

It includes a copy of the guide and needs no clone. Otherwise give the agent
[`agents/frontend.md`](../agents/frontend.md), the selected profiles, and this page. In both cases the
agent must inspect first, present Impact Preflight, preserve project-local rules,
apply only authorized changes, and rerun both project checks and conformance.

The project guide, `llms.txt`, and `llms-full.txt` are generated. Change
`stack.yaml`, `agent-contract.json`, or `profiles/`, and run `pnpm generate:agents`.

## Evaluate an Agent

Run `pnpm eval:self-test` to verify the scorer. Supply real agent selections with
`pnpm eval -- --results <file>` as documented in [`evals/README.md`](../evals/README.md).
Golden scenarios are regression tests for the blueprint's interpretation, not a
substitute for testing code produced by the agent.
