---
title: "Why Astral for Python Tooling"
updated: "2026-12-25"
tier: 3
---

# Why Astral for Python Tooling

## Decision

Use uv, Ruff, and ty as the tooling of the Python stack. The stack itself is
[planned](../backlog/ROADMAP.md#planned), not released.

| Tool                                 | Version (2026-12-25) | Job                                                 | Replaces                                        |
| ------------------------------------ | -------------------- | --------------------------------------------------- | ----------------------------------------------- |
| [uv](https://docs.astral.sh/uv/)     | `0.14.0`             | Python versions, packages, lockfile, and workspaces | pip, pip-tools, pipx, Poetry, pyenv, virtualenv |
| [Ruff](https://docs.astral.sh/ruff/) | `0.17.8`             | Linting and formatting                              | Flake8 and its plugins, isort, Black            |
| [ty](https://docs.astral.sh/ty/)     | `1.5.0`              | Type checking and editor support                    | mypy, Pyright                                   |

## Reasons

1. **One set of commands** — An agent has to know three tools from one vendor, not seven that each
   have their own configuration. Fewer choices means fewer different answers.
2. **Reproducible installs** — `uv.lock` fixes every dependency, and uv also installs the Python
   version of the project. It plays the role of pnpm and `rust-toolchain.toml` together.
3. **Fast feedback** — Astral reports that uv and Ruff are 10 to 100 times faster than the tools
   that they replace, and ty faster than mypy and Pyright. We have not measured it. Fast checks
   matter because an agent runs them after every change.
4. **Same policy as the other stacks** — The blueprint already prefers native tools on the build and
   test path. All three are written in Rust.
5. **Mature enough** — uv describes itself as stable and widely used in production. ty has been
   recommended for production since 1.0, on 2026-12-01.

## Trade-offs

- **One vendor.** In March 2026 Astral [agreed to join OpenAI](https://astral.sh/blog/openai). Both
  say that the tools stay open source; we found no confirmation that the deal has closed. The
  licenses are permissive (MIT, and Apache 2.0 for uv), so a fork is possible.
- **uv and Ruff are below 1.0.** Minor versions can break, so pin a range inside one minor.
- **ty reached 1.0 this month.** Its minor versions can report new type errors. Pin the exact
  version in CI.
- **Preview commands.** `uv audit`, `uv format`, and `uv check` are not stable yet.

## Alternatives Considered

| Alternative              | Why Not                                                                   |
| ------------------------ | ------------------------------------------------------------------------- |
| Poetry with pyenv        | Two tools for what uv does alone                                          |
| pip with pip-tools       | No project workflow, and Python versions need another tool                |
| Black, isort, and Flake8 | Three tools and configurations for what Ruff does alone                   |
| mypy or Pyright          | The way back if ty lacks something that a project needs, such as a plugin |

## Rule

Do not mix these with the tools that they replace. A project that already works with Poetry or mypy
can keep it as a recorded decision.

## Status

⭐ Default tooling of the planned Python stack ([ADR-038](../docs/adr/0012-python-stack-foundation.md)).
