---
title: "Under Evaluation"
version: "3.0.0"
updated: "2026-12-06"
tier: 4
---

# Under Evaluation

Technologies being actively evaluated for potential inclusion in the stack.

| Technology                  | Scope                                                                        | Blocker                                                                                                                             | ETA      | Revisit trigger                                                                                                                                                      |
| --------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **React Compiler adoption** | Default-on auto-memoization                                                  | Stable 1.x exists; prove library compatibility, diagnostics, and measured value before defaulting                                   | Watching | —                                                                                                                                                                    |
| **Biome**                   | Replace ESLint + Prettier (Husky stays)                                      | Confirm required type-aware and React ecosystem rule parity                                                                         | Watching | Compared together with Oxlint + Oxfmt (see sequence)                                                                                                                 |
| **tsrs**                    | Experimental TypeScript type checker                                         | Diagnostic and project-reference parity, platforms, editor support, and representative benchmarks                                   | Watching | tsrs leaves experimental status or the blueprint pins the TypeScript version tsrs targets                                                                            |
| **Oxlint + Oxfmt**          | Potential lint and format alternative                                        | Prove React, accessibility, type-aware rule and format parity against existing CI                                                   | Watching | tsrs result recorded; Oxfmt reaches 1.0 or Oxlint ships tsrs-powered type-aware rules                                                                                |
| **Vite+**                   | Integrated development toolchain                                             | Validate bundled Vitest 5 and beta tsrs, pnpm, CI parity, migration and exit paths                                                  | Watching | Oxlint + Oxfmt decision recorded; [1.8.0 follow-up](../docs/research/2026-11-tooling-and-data-evaluation.md#vite-follow-up--2026-11-28) (`1.9.0` noted `2026-12-06`) |
| **fate**                    | Normalized server-state alternative                                          | Validate API integration, cache correctness, operational maturity, and migration cost                                               | Watching | A consuming project needs normalized server state beyond TanStack Query                                                                                              |
| **Void**                    | Vite-based full-stack and deployment platform                                | Validate hosting portability, security boundaries, operational maturity, and project need                                           | Watching | A consuming project has a concrete full-stack requirement                                                                                                            |
| **TanStack Start**          | Full-stack framework (SSR/streaming with TanStack Router)                    | Production evidence and a clear use case beyond the client blueprint                                                                | Watching | —                                                                                                                                                                    |
| **TanStack Store**          | Candidate client state alternative to Zustand (reactive, framework-agnostic) | Reach v1 GA (`0.11.3`, pre-1.0); triggers evidence-based review                                                                     | Watching | —                                                                                                                                                                    |
| **Drizzle ORM**             | TypeScript ORM / SQL-first data access                                       | Reach v1 GA (`1.0.0-rc.6`; npm latest is `0.45.4`; Prisma `8.0.0-rc.40` also pre-GA)                                                | Watching | —                                                                                                                                                                    |
| **Temporal API**            | Replace date-fns with native date handling                                   | Baseline/cross-browser support (`Stage 4`; Safari `27.3` Beta adds support, stable Safari/Baseline pending) plus migration evidence | Watching | —                                                                                                                                                                    |
| **Signals (TC39)**          | Potential reactive primitive for state management                            | Specification stage                                                                                                                 | Watching | —                                                                                                                                                                    |
| **better-sqlite3**          | Electron-local SQLite persistence                                            | Native ABI/prebuild compatibility must be proven for the exact Electron release matrix                                              | Watching | —                                                                                                                                                                    |
| **DESIGN.md**               | Promotion from provisional to recommended design contract                    | Alpha specification and pre-1.0 CLI must demonstrate migration compatibility                                                        | Watching | —                                                                                                                                                                    |

See [Tooling and data evaluation protocol](../docs/research/2026-11-tooling-and-data-evaluation.md)
for evidence requirements, comparisons, the current decision, and the evaluation
sequence for tsrs, Oxlint + Oxfmt (with Biome), Vite+, fate, and Void. Revisit
triggers marked — have not been recorded yet.

## Evaluation Criteria

For a technology to be added to the stack, it must:

1. **Solve a real problem** — Address a gap or significantly improve over current solution
2. **Be stable** — At least v1.0 with production track record
3. **Be maintained** — Active development, responsive to issues
4. **Have ecosystem support** — Works with rest of the stack
5. **Be AI-friendly** — Sufficient training data for LLMs to generate quality code
6. **Not duplicate** — Doesn't overlap with existing stack technology

## How to Propose

See [.github/ISSUE_TEMPLATE/propose-addition.md](../.github/ISSUE_TEMPLATE/propose-addition.md).
