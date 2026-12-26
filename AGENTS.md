# Stack Blueprint: Maintainer Guide

> For agents that change **this repository**. To apply the blueprint in another
> project, read [agents/frontend.md](agents/frontend.md) or
> [agents/rust.md](agents/rust.md), or [agents/go.md](agents/go.md) instead.

This repository holds decisions, rules, and checks. It has no application code. The
rules in `agents/` describe consuming projects, not this one.

## Sources of truth

| To change                                 | Edit                                                                                            | Then run                        |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------- |
| A version, install command, or ban        | `stack.yaml`                                                                                    | `pnpm generate:agents`          |
| A rule agents must follow                 | `agent-contract.json`                                                                           | `pnpm generate:agents`          |
| What the checker requires from a project  | `profiles/*.json`                                                                               | `pnpm generate:agents`          |
| A TypeScript rule that a linter can prove | `eslint/index.js`, `oxlint/index.js`                                                            | `pnpm test:eslint`              |
| A Rust lint or a banned crate             | `[lints]`, `clippy.toml`, and `deny.toml` in `templates/rust-api.md`; bans also in `stack.yaml` | `pnpm test:rust-templates`      |
| The explanation of a layer or a decision  | `stack/`, `targets/`, `guides/`, `rationale/`                                                   | `pnpm check`                    |
| A frontend template                       | `templates/`                                                                                    | `pnpm test:templates`           |
| A Rust template                           | `templates/rust-*.md`                                                                           | `pnpm test:rust-templates`      |
| A Go template, or a banned Go module      | `templates/go-*.md`; bans in `stack.yaml`                                                       | `pnpm test:go-templates`        |
| The template with React and Rust          | `templates/react-rust.md`                                                                       | `pnpm test:full-stack-template` |
| A queue template in TypeScript            | `templates/cloudflare-queues.md`, `templates/postgres-jobs.md`                                  | `pnpm test:queue-templates`     |

`agents/*.md`, `llms.txt`, `llms-full.txt`, and the skill's `references/` are generated.
Never edit them by hand.

## Checks

- `pnpm check` runs everything that works offline. Run it before every commit.
- `pnpm test:templates` builds a real project from the templates. It needs the network.
- `pnpm test:full-stack-template` builds the repository with React and Rust. It needs Rust and
  the network, and ports 8080 and 4173 free.
- `pnpm test:rust-templates` does the same for Rust. It needs Rust, cargo-nextest, and
  cargo-deny, plus Docker for the image, `DATABASE_URL` for a Postgres with pgvector 0.8.7, and
  `QDRANT_URL`. Add `api`, `sqlite`, or `mcp` to run only that part.
- `pnpm test:go-templates` does the same for Go. It needs Go, golangci-lint, and sqlc, plus Docker for
  the image and `DATABASE_URL` for a Postgres where it can create databases.
- `pnpm test:queue-templates` tests the two TypeScript templates for jobs. It needs the network,
  and `DATABASE_URL` for the Postgres one.
- `pnpm test:compatibility-dates` starts a Worker with each compatibility date in the
  documents. It needs the network.
- `pnpm test:security-template` runs the scripts of the security review workflow against the
  pinned skill, with a stand-in for the agent. It needs the network.
- Add a conformance case in `scripts/test-conformance.mjs` for every checker change,
  and a golden scenario in `evals/scenarios.json` when profile selection changes.

## Rules for this repository

- Verify a version or deprecation on the official source before you write it, and use
  explicit dates and versions. `pnpm check` fails when a document disagrees with
  `stack.yaml`.
- Never remove a decision silently. Deprecate it with a reason and a migration path.
  Removing a technology or changing an architecture principle needs an ADR and a MAJOR
  version.
- Record architecture decisions in `docs/adr/`, list them in `DECISIONS.md`, and add
  every user-visible change to `CHANGELOG.md`.
- Keep the wording of past changelog entries, ADRs, and research.
- Write every commit and pull request title as a Conventional Commit. A Git hook and CI
  reject the rest; never skip the hook with `--no-verify`. The types are in
  [CONTRIBUTING](.github/CONTRIBUTING.md#commit-messages).
- Use the terms defined in `CONTEXT.md`.
- When you rename a profile requirement, keep the old ID in `former_ids`.
- If the context is ambiguous or conflicting, ask before you change a decision.

The full procedure is in
[blueprint-maintenance](.claude/skills/blueprint-maintenance/SKILL.md).

## Agent skills

### Issue tracker

Issues and PRDs are tracked in GitHub. See `docs/agents/issue-tracker.md`.

### Domain docs

This is a single-context repository. See `docs/agents/domain.md`.
