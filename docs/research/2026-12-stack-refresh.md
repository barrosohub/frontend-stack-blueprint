---
title: "Ecosystem Stack Refresh and Contract Audit — 2026-12-06"
version: "3.0.0"
updated: "2026-12-06"
tier: 3
---

# Ecosystem Stack Refresh and Contract Audit — 2026-12-06

## Scope and Method

This audit compares the Frontend Stack Blueprint `2.0.0` baseline (last refreshed
on `2026-07-30`) against live npm registry metadata, GitHub releases, official
security advisories, and runtime schedules observed on **2026-12-06**, plus an
internal drift review of schemas, conformance profiles, templates, and entry
points.

Only **GA** releases and patched release lines are promoted. Release candidates,
betas, and alphas (`typescript@7.1.1-rc`, `prisma@8.0.0-rc.40`,
`drizzle-orm@1.0.0-rc.6`, `@tanstack/store@0.11.3`, `@google/design.md@0.4.0`,
and experimental toolchain candidates) remain tracked in
[backlog/under-evaluation.md](../../backlog/under-evaluation.md).

## Executive Summary

| Area                | Previous (2.0.0)                                                    | Verified GA State (2026-12-06)                                                            | Decision (3.0.0)                                                                    |
| ------------------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Node.js             | `24 LTS` default (`26` Current)                                     | Node.js `26` entered Active LTS on `2026-10-28` (`26.13.x`)                               | Promote **Node.js 26 LTS** as new-project default; keep 24 and 22.22+ LTS supported |
| pnpm                | `11.18.0`                                                           | `12.26.0` (Rust rewrite, GA `2026-08-26`, lockfile compatible)                            | Upgrade baseline to **pnpm ≥12** (`12.26.0`)                                        |
| React               | `19.2.8`                                                            | `19.3.1` GA; `19.2.9` security backport (`2026-10-14` RSC RCE/DoS)                        | Set min **`>=19.2.9 <20.0.0`**, current **`19.3.1`**; document `CVE-2026-126187`    |
| TypeScript          | `7.0.2`                                                             | `7.0.2` GA (`7.1.1-rc` is RC)                                                             | Keep **`7.0.2`**; keep `7.1` out until GA                                           |
| Vite / Plugin React | `8.2.0` / `6.0.5`                                                   | `8.4.1` / `6.3.1` (`create-vite` `9.4.0`)                                                 | Refresh within Vite 8 major                                                         |
| Vitest + Testing    | `4.1.10`, `jest-dom 7`                                              | `5.1.2` (`>=5.0.5` patches `CVE-2026-112948`), `jest-dom 8.0.0`, `rtl 16.3.3`             | Upgrade baseline to **Vitest ≥5.0.5** (`5.1.2`) and `jest-dom 8`                    |
| MSW                 | `2.15.0`                                                            | `3.0.9` (ESM-only, Node ≥22.12, TS ≥5.9)                                                  | Upgrade to **MSW ≥3** (`3.0.9`)                                                     |
| ESLint / Prettier   | `10.8.0` / `3.9.6`                                                  | `10.16.0`, `typescript-eslint 8.74.0`, `prettier 3.10.2`                                  | Refresh and migrate template from deprecated `tseslint.config` to `defineConfig`    |
| UI / Styling        | Base UI `1.6.0`, shadcn `4.16.0`, Motion `12.43.0`                  | Base UI `1.9.0`, shadcn `4.24.1`, Tailwind `4.3.5`, Motion `15.0.1`                       | Refresh UI libs; upgrade Motion to **≥15** (`15.0.1`)                               |
| Forms / Zod         | RHF `7.83.0`, Zod `4.4.3`                                           | RHF `7.93.0`, Zod `4.6.7`, `@hookform/resolvers 7.0.12`                                   | Refresh versions; fix broken Zod 3 syntax (`errorMap`, `.flatten()`) in templates   |
| Data Access         | `prisma @prisma/client` unpinned (`7.9.1`)                          | `prisma@latest` resolves `8.0.0-rc.40` while `@prisma/client@latest` resolves `7.10.1`    | **Pin `prisma@^7.10.1 @prisma/client@^7.10.1`** until Prisma 8 reaches GA           |
| Advanced & i18n     | Table 8, Mermaid 11, react-intl 10                                  | Table `9.3.1`, Mermaid `12.4.1`, Recharts `3.11.3`, PDF.js `6.5.438`, `react-intl 12.2.3` | Upgrade GA majors (`Table 9`, `Mermaid 12`, `react-intl 12`)                        |
| Observability       | Sentry `10.69.0`, OTel `api 1.9.1`                                  | Sentry `11.23.0`, OTel `sdk-trace-web 2.12.0` (`api` peer `<1.10.0`)                      | Upgrade Sentry to **≥11**; pin `@opentelemetry/api@^1.9.1` due to peer cap          |
| Targets             | Electron `43.2.0` / Forge `7.11.2`, PWA `1.3.0`, Storybook `10.5.5` | Electron `45.6.1` / Forge `8.0.1`, `vite-plugin-pwa 2.0.0`, Storybook `11.0.2`            | Upgrade GA majors across targets and component platform                             |
| Dates / Temporal    | Stage 4, no Safari                                                  | Safari 27.3 Beta adds `Temporal`; stable Safari still pending                             | Keep `date-fns 4.4.0` + `@date-fns/tz 1.5.0`; clean up remaining `Stage 3` docs     |

## Key Findings Beyond Version Bumps

1. **React Server Components October 2026 security patches (`19.2.9` / `19.3.1`):**
   `CVE-2026-126187` (`GHSA-xqc2-xf4c-x3h3`) and `GHSA-h3gv-c5rc-p453` require
   at least `19.2.9` on the 19.2 branch or `19.3.1` on the 19.3 branch whenever
   frameworks or bundlers use RSC Flight packages.
2. **Prisma `latest` dist-tag mismatch:** Installing `prisma` without a major
   range pulls `8.0.0-rc.40` while `@prisma/client` resolves `7.10.1`. All
   blueprint install commands now pin `^7.10.1` explicitly.
3. **OpenTelemetry peer constraint:** `@opentelemetry/sdk-trace-web@2.12.0`
   specifies `@opentelemetry/api >=1.0.0 <1.10.0`, so `@opentelemetry/api` must
   remain pinned on `1.9.1` even though `1.10.0` is published on npm.
4. **Template and TypeScript 7 / React 19 compatibility fixes:**
   - Removed `: JSX.Element` global namespace return annotations (unavailable in
     `@types/react` 19) in favor of `React.JSX.Element`.
   - Updated `templates/zod-form-example.md` and `templates/env-contract.md` for
     Zod 4 APIs (`error` instead of removed `errorMap`, `z.email()`, `z.url()`,
     `z.flattenError()`).
   - Migrated `templates/eslint.config.md` from deprecated `tseslint.config()`
     to `defineConfig()` from `"eslint/config"` and from
     `explicit-function-return-type` to `explicit-module-boundary-types`.
   - Migrated `templates/vitest.config.md` from CommonJS `__dirname` to Vite 8's
     `resolve: { tsconfigPaths: true }`.
5. **Conformance contract alignment and hardening:**
   - Fixed false-negative mismatches between `profiles/*.json` and the guides/templates
     (`src/shared/api/request.ts`, `e2e/*.spec.ts`, `src/preload/index.ts`,
     `src/**/*.stories.tsx`, VitePWA inline manifest, `"ci"` script).
   - Added semver `min_version` checks, glob matching, banned-package detection
     driven from `stack.yaml`, and new `tauri-app` and `design-system` profiles.
