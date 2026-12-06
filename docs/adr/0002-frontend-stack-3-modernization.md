# ADR-028: Frontend Stack Blueprint 3.0 Modernization

- Status: Accepted
- Date: 2026-12-06

## Context

Between the `2.0.0` baseline (`2026-07-30`) and `2026-12-06`, several core and
capability-gated dependencies shipped GA major releases or critical security
updates, while internal audits surfaced schema gaps, template regressions, and
conformance mismatches between `profiles/` and `guides/` / `templates/`:

- Node.js 26 entered Active LTS (`2026-10-28`).
- pnpm 12 shipped as GA (`2026-08-26`) with a Rust CLI retaining pnpm 11 lockfile
  and command semantics.
- React shipped `19.3.1` and `19.2.9` (`2026-10-14`) to fix critical RSC Flight
  vulnerabilities (`CVE-2026-126187` / `GHSA-xqc2-xf4c-x3h3` and `GHSA-h3gv-c5rc-p453`).
- Vitest 5 (`>=5.0.5`), MSW 3, Motion 15, Storybook 11, TanStack Table 9, Mermaid 12,
  react-intl 12, Sentry 11, Electron 45 / Forge 8, and vite-plugin-pwa 2 reached GA.
- Meanwhile, `prisma@latest` began resolving `8.0.0-rc.40` while Prisma 8 is not GA,
  making unpinned `pnpm add prisma` unsafe.
- Conformance profiles previously checked presence only, ignoring banned packages
  and major version floors, and diverged from prescribed paths in `guides/` and
  `templates/`.

## Decision

Adopt the GA versions and hardened contract rules in `stack.yaml` as **Blueprint
3.0.0** (`2026-12-06`):

1. Promote Node.js 26 LTS and pnpm 12 (`>=12.0.0`) as defaults while preserving
   maintained Node.js 24 LTS and 22.22+ LTS compatibility.
2. Require React `>=19.2.9` (current `19.3.1`), Vitest `>=5.0.5` (with
   `@testing-library/jest-dom` 8 and `@testing-library/dom`), MSW 3, Motion 15,
   Storybook 11, TanStack Table 9, Mermaid 12, react-intl 12, Sentry 11,
   Electron 45 / Forge 8, and `vite-plugin-pwa` 2.
3. Keep release candidates and pre-1.0 packages (`prisma@8-rc`, `typescript@7.1-rc`,
   `drizzle-orm@1-rc`, `@tanstack/store@0.11.x`, `@google/design.md@0.4.0`, and
   `Vite+`) out of default promotion, and explicitly pin Prisma 7 (`^7.10.1`)
   and `@opentelemetry/api` (`^1.9.1`).
4. Harden `schemas/stack.schema.json`, `scripts/check-project-conformance.mjs`,
   `scripts/check-blueprint.mjs`, and `profiles/*.json` with banned-package
   enforcement, semver floor checks, glob matching, and `tauri-app` /
   `design-system` profiles aligned with blueprint templates.

## Consequences

- Consuming projects targeting `2.0.0` must migrate major dependencies (pnpm 12,
  Vitest 5, MSW 3, Motion 15, etc.) before bumping `blueprint.config.json` to `3.0.0`.
- Automated conformance reports now catch banned packages (`redux`, `mobx`, `jest`,
  `moment`, `dayjs`, `formik`, `yup`, `styled-components`, `@emotion/*`) and
  outdated core/capability majors unless explicitly waived.
- Templates compile cleanly against TypeScript 7, React 19, Zod 4, Vitest 5, and
  ESLint 10 without global `JSX.Element` or deprecated config APIs.

## Evidence

See [docs/research/2026-12-stack-refresh.md](../research/2026-12-stack-refresh.md)
for the live package registry, security advisory, and conformance audit.
