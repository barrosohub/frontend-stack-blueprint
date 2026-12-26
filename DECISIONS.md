# Architecture Decision Records

This document summarizes the major technology decisions made for the
Stack Blueprint. The detail of each one is in `rationale/` (ADR-001 to ADR-026) or
in `docs/adr/` (ADR-027 and later).

## Active Decisions

| #       | Decision                                                                      | Date       | Rationale                                                                                                                                   |
| ------- | ----------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| ADR-001 | React as UI framework                                                         | 2026-02-28 | [why-react.md](rationale/why-react.md)                                                                                                      |
| ADR-002 | Vite as build tool                                                            | 2026-02-28 | [why-vite.md](rationale/why-vite.md)                                                                                                        |
| ADR-003 | Vitest as test runner                                                         | 2026-02-28 | [why-vitest.md](rationale/why-vitest.md)                                                                                                    |
| ADR-004 | Zustand + TanStack Query for state                                            | 2026-02-28 | [why-tanstack.md](rationale/why-tanstack.md)                                                                                                |
| ADR-005 | TanStack Router as default router                                             | 2026-02-28 | [why-tanstack-router.md](rationale/why-tanstack-router.md)                                                                                  |
| ADR-006 | Base UI default; Radix UI remains a supported alternative                     | 2026-07-30 | [why-radix.md](rationale/why-radix.md)                                                                                                      |
| ADR-007 | shadcn/ui as recommended pre-styled UI                                        | 2026-02-28 | [why-shadcn-ui.md](rationale/why-shadcn-ui.md)                                                                                              |
| ADR-008 | Tailwind CSS for styling                                                      | 2026-02-28 | [why-tailwind.md](rationale/why-tailwind.md)                                                                                                |
| ADR-009 | React Hook Form + Zod for forms                                               | 2026-02-28 | [why-rhf-zod.md](rationale/why-rhf-zod.md)                                                                                                  |
| ADR-010 | date-fns for date manipulation                                                | 2026-02-28 | [why-date-fns.md](rationale/why-date-fns.md)                                                                                                |
| ADR-011 | Lexical over ProseMirror (primary)                                            | 2026-02-28 | [why-lexical-over-prosemirror.md](rationale/why-lexical-over-prosemirror.md)                                                                |
| ADR-012 | Electron vs Tauri comparison                                                  | 2026-02-28 | [electron-vs-tauri.md](rationale/electron-vs-tauri.md)                                                                                      |
| ADR-013 | Better Auth for optional authentication                                       | 2026-03-09 | [why-better-auth.md](rationale/why-better-auth.md)                                                                                          |
| ADR-014 | Neon for optional managed Postgres                                            | 2026-03-09 | [why-neon.md](rationale/why-neon.md)                                                                                                        |
| ADR-015 | Cloudflare R2 for optional object storage                                     | 2026-03-09 | [why-cloudflare-r2.md](rationale/why-cloudflare-r2.md)                                                                                      |
| ADR-016 | Resend for optional email delivery                                            | 2026-03-09 | [why-resend.md](rationale/why-resend.md)                                                                                                    |
| ADR-017 | pnpm as default package manager                                               | 2026-03-09 | [why-pnpm.md](rationale/why-pnpm.md)                                                                                                        |
| ADR-018 | Bun as alternative JavaScript runtime                                         | 2026-03-09 | [why-bun-runtime.md](rationale/why-bun-runtime.md)                                                                                          |
| ADR-019 | Cloudflare Pages vs Vercel for cloud frontend deployment (updated by ADR-031) | 2026-03-09 | [cloudflare-pages-vs-vercel.md](rationale/cloudflare-pages-vs-vercel.md)                                                                    |
| ADR-020 | Prisma as optional TypeScript ORM                                             | 2026-03-09 | [why-prisma.md](rationale/why-prisma.md)                                                                                                    |
| ADR-021 | Cloudflare D1 as Cloudflare-specific serverless database option               | 2026-03-09 | [why-cloudflare-d1.md](rationale/why-cloudflare-d1.md)                                                                                      |
| ADR-022 | Cloudflare KV for optional key-value storage                                  | 2026-03-09 | [why-cloudflare-kv.md](rationale/why-cloudflare-kv.md)                                                                                      |
| ADR-023 | Capability-gated advanced frontend libraries                                  | 2026-07-13 | [why-advanced-capabilities.md](rationale/why-advanced-capabilities.md)                                                                      |
| ADR-024 | DESIGN.md as provisional optional design contract                             | 2026-07-13 | [why-design-md.md](rationale/why-design-md.md)                                                                                              |
| ADR-025 | Production Reliability as a verifiable, profile-based contract                | 2026-07-13 | [why-production-reliability.md](rationale/why-production-reliability.md)                                                                    |
| ADR-026 | Agent-native contracts for deterministic blueprint consumption                | 2026-07-13 | [why-agent-native-contracts.md](rationale/why-agent-native-contracts.md)                                                                    |
| ADR-027 | Frontend Stack Blueprint 2.0 modernization                                    | 2026-07-30 | [0001-frontend-stack-2-modernization.md](docs/adr/0001-frontend-stack-2-modernization.md)                                                   |
| ADR-028 | Frontend Stack Blueprint 3.0 modernization                                    | 2026-12-06 | [0002-frontend-stack-3-modernization.md](docs/adr/0002-frontend-stack-3-modernization.md)                                                   |
| ADR-029 | Cloudflare 2026 GA portfolio and Worker profile expansion                     | 2026-12-06 | [0003-cloudflare-2026-ecosystem-expansion.md](docs/adr/0003-cloudflare-2026-ecosystem-expansion.md)                                         |
| ADR-030 | Vite-First Build Policy and Native-Speed Tooling Policy                       | 2026-12-11 | [0004-vite-first-native-speed-tooling.md](docs/adr/0004-vite-first-native-speed-tooling.md)                                                 |
| ADR-031 | Cloudflare-First Deployment Policy and entry-point streamlining               | 2026-12-11 | [0005-cloudflare-first-deployment-and-entrypoint-streamlining.md](docs/adr/0005-cloudflare-first-deployment-and-entrypoint-streamlining.md) |
| ADR-032 | Stack Blueprint rename and language-neutral core                              | 2026-12-24 | [0006-stack-blueprint-rename-and-neutral-core.md](docs/adr/0006-stack-blueprint-rename-and-neutral-core.md)                                 |
| ADR-033 | Generated agent guides and rule levels                                        | 2026-12-24 | [0007-generated-guides-and-rule-levels.md](docs/adr/0007-generated-guides-and-rule-levels.md)                                               |
| ADR-034 | ESLint preset and installable skill                                           | 2026-12-24 | [0008-eslint-preset-and-installable-skill.md](docs/adr/0008-eslint-preset-and-installable-skill.md)                                         |
| ADR-035 | Rust stack                                                                    | 2026-12-25 | [0009-rust-stack.md](docs/adr/0009-rust-stack.md)                                                                                           |
| ADR-036 | Security review with an external skill                                        | 2026-12-25 | [0010-security-review.md](docs/adr/0010-security-review.md)                                                                                 |
| ADR-037 | AGENTS.md as the only root entry point                                        | 2026-12-25 | [0011-agents-md-only.md](docs/adr/0011-agents-md-only.md)                                                                                   |
| ADR-038 | Python stack foundation: Astral tooling and FastAPI                           | 2026-12-25 | [0012-python-stack-foundation.md](docs/adr/0012-python-stack-foundation.md)                                                                 |
| ADR-039 | React and Rust in one repository                                              | 2026-12-25 | [0013-react-and-rust-in-one-repository.md](docs/adr/0013-react-and-rust-in-one-repository.md)                                               |
| ADR-040 | Email providers: Resend, Brevo, SMTP2GO, and Cloudflare                       | 2026-12-25 | [0014-email-providers.md](docs/adr/0014-email-providers.md)                                                                                 |
| ADR-041 | Secret scanning with Betterleaks                                              | 2026-12-25 | [0015-secret-scanning.md](docs/adr/0015-secret-scanning.md)                                                                                 |
| ADR-042 | Oxlint as the default linter                                                  | 2026-12-25 | [0016-oxlint-default-linter.md](docs/adr/0016-oxlint-default-linter.md)                                                                     |
| ADR-043 | Lowest total cost, starting at zero                                           | 2026-12-25 | [0017-lowest-total-cost.md](docs/adr/0017-lowest-total-cost.md)                                                                             |
| ADR-044 | React for the web, Rust first for the backend                                 | 2026-12-25 | [0018-choose-a-stack.md](docs/adr/0018-choose-a-stack.md)                                                                                   |
| ADR-045 | Scan agent skills, and Semgrep without CodeQL                                 | 2026-12-25 | [0019-scan-agent-skills-and-code.md](docs/adr/0019-scan-agent-skills-and-code.md)                                                           |
| ADR-046 | Queues and background jobs                                                    | 2026-12-25 | [0020-queues-and-background-jobs.md](docs/adr/0020-queues-and-background-jobs.md)                                                           |
| ADR-047 | Post-quantum key exchange                                                     | 2026-12-25 | [0021-post-quantum-key-exchange.md](docs/adr/0021-post-quantum-key-exchange.md)                                                             |

## Principles

- New decisions go in `docs/adr/`; `rationale/` explains one technology
- New decisions follow the same format
- Changes to decisions require a MINOR or MAJOR version bump
