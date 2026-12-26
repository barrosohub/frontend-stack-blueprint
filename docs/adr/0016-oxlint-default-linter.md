---
title: "ADR-042: Oxlint as the Default Linter"
version: "4.4.0"
updated: "2026-12-25"
tier: 3
---

# ADR-042: Oxlint as the Default Linter

- **Status:** Accepted (`2026-12-25`)
- **Related:** Extends [ADR-034](0008-eslint-preset-and-installable-skill.md). Applies the
  native-speed policy of [ADR-030](0004-vite-first-native-speed-tooling.md).

## Context

The evaluation plan kept Oxlint and Oxfmt together and waited for Oxfmt 1.0. Oxfmt is still below 1.0,
but Oxlint is stable and does not depend on it.

ESLint also held the project back in one place: `typescript-eslint` does not support TypeScript 7, so
every project needed two aliases to install TypeScript 6 next to it.

## Trial

On 2026-12-25 we ran both linters on a project generated from the templates, with two files full of
deliberate mistakes. Oxlint `1.99.0` with `oxlint-tsgolint` `7.1.2000`, ESLint `10.17.0` with
`typescript-eslint` `8.75.0`, on one Arm machine:

| Measure             | ESLint | Oxlint |
| ------------------- | -----: | -----: |
| Problems found      |     35 |     35 |
| Time                |    7 s |    1 s |
| Memory at the peak  | 712 MB | 148 MB |
| TypeScript 6 needed |    Yes |     No |

The problems are the same. One of them is reported one line earlier. It is a small project, so read the
time as a direction, not as a benchmark.

## Decision

1. **Oxlint is the default linter.** The package exports the configuration as `stack-blueprint/oxlint`,
   with each rule listed by name.
2. **ESLint stays approved** as the alternative, with the same rules and without an exception. CI tests
   both templates.
3. **Prettier stays the formatter** until Oxfmt reaches 1.0 and passes its own comparison.
4. **TypeScript 7 without aliases** is the default install. Only projects on ESLint need them.

## Risks We Accept

- **JS plugins are in alpha in Oxlint.** Our four rules depend on them. The same rules run in ESLint, so
  there is a way back.
- **`typescript/no-unnecessary-condition` is still in the `nursery` category.** Without it, Oxlint
  missed problems that ESLint found.
- **Oxlint must not see `node_modules`.** Without that ignore pattern, it used more than 6 GB of memory in
  our test. The template keeps the pattern with a comment.

## Alternatives

- **Wait for Oxfmt 1.0:** it delays the faster linter for a reason that does not affect linting.
- **Change both now:** the formatter would be below 1.0 and would touch every file of a project.
- **Biome:** one tool for both jobs, but it cannot run our rules as they are.

## Versioning

**MINOR (`4.4.0`).** The checker accepts any real `lint` script, and existing projects do not have to move.
