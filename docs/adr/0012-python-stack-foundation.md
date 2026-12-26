---
title: "ADR-038: Python Stack Foundation"
version: "4.2.0"
updated: "2026-12-25"
tier: 3
---

# ADR-038: Python Stack Foundation

- **Status:** Accepted (`2026-12-25`)
- **Related:** Follows the pattern of [ADR-035](0009-rust-stack.md) for a second backend
  language.

## Context

Python will be the third stack, because most agent frameworks are written in it. Its profiles,
checker support, guide, and templates come in a later version. The tools and API frameworks
are decided now, so that the work does not start from a blank page.

## Decision

1. **Tooling:** the tools of Astral. uv for Python versions, packages, and lockfiles; Ruff for
   linting and formatting; ty for types. See [why](../../rationale/why-astral-python-tooling.md).
2. **APIs:** FastAPI is the default. Litestar is the alternative for a large API that wants more
   structure. Django Ninja is the choice when the product needs the ORM, login, and admin of
   Django. See [why](../../rationale/why-fastapi.md).
3. **Below 1.0:** uv, Ruff, and FastAPI need the same treatment as Rust crates below 1.0: a
   recorded reason and a range inside one minor.

## Consequences

- Python is **not supported yet**. No profile, version in `stack.yaml`, or template exists, and
  the checker does not read `pyproject.toml`.
- Versions are verified again when the stack is built.
- `uv audit`, `uv format`, and `uv check` are preview commands. Until they are stable, templates
  call Ruff and ty directly, and the dependency audit needs its own decision.
