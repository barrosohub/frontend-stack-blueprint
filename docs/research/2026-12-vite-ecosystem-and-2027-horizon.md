---
title: "Vite Ecosystem, Version Audit, and 2027 Horizon — 2026-12-11"
version: "3.4.0"
updated: "2026-12-11"
tier: 3
---

# Vite Ecosystem, Version Audit, and 2027 Horizon — 2026-12-11

## Scope and Method

Evidence for [ADR-030](../adr/0004-vite-first-native-speed-tooling.md) and the
`3.3.0` refresh. Versions come from npm registry `dist-tags` observed on
**2026-12-11**, the vite.dev blog (Vite 8.4 announcement, 2026-11-26), the Vite+
`1.10.0` release notes (2026-12-09), and the Oxc tracker for Oxfmt 1.0.

## Vite Ecosystem Snapshot

| Package                    | npm latest          | Decision                                               |
| -------------------------- | ------------------- | ------------------------------------------------------ |
| `vite`                     | `8.4.2`             | Pinned current; mandatory top priority                 |
| `rolldown`                 | `1.5.0`             | Consumed through Vite only (Vite 8.4.2 pins `~1.4.0`)  |
| `vitest`                   | `5.1.2`             | Pinned current; `5.2.0-beta.2` tracked                 |
| `@vitejs/plugin-react`     | `6.3.1`             | Approved; Oxc-based Fast Refresh                       |
| `@vitejs/plugin-react-oxc` | `0.4.3`             | Deprecated upstream; flagged by the integrity check    |
| `create-vite`              | `9.4.0`             | Official scaffold                                      |
| `@tailwindcss/vite`        | `4.3.5`             | Approved; Oxide (Rust) + Lightning CSS `1.33.0`        |
| `@cloudflare/vite-plugin`  | `2.0.3` / `1.72.2`  | Pin stays on `1.x`; `2.x` tracked                      |
| `vite-plugin-pwa`          | `2.0.0`             | Approved (capability-gated)                            |
| `@storybook/react-vite`    | `11.0.5`            | Approved (capability-gated)                            |
| `@tanstack/react-start`    | `1.170.1`           | Under evaluation (Vite-based SSR)                      |
| `vite-plus`                | `1.10.0`            | Under evaluation                                       |
| `oxlint` / `oxfmt`         | `1.97.0` / `0.82.0` | Under evaluation (Oxfmt pre-1.0, 1.0 targeted Q4 2026) |
| `tsrs`                     | `7.1.0-rc.3`        | Under evaluation                                       |
| `@vitejs/devtools`         | `0.9.2`             | Not adopted (pre-1.0)                                  |

Vite 8.4 highlights relevant to the blueprint: an opt-in allow-list file-serve
check planned as the next-major default, subpath imports recommended over
aliases for new code, highly experimental bundled dev mode for SSR, and Wasm
source-phase imports. None of these changes the current templates.

## Version Audit

### Stable now (updated directly)

React Router `8.5.4`, Vite `8.4.2`, Playwright `1.66.0`, MSW `3.0.10`,
Storybook `11.0.5`, ESLint `10.17.0`, typescript-eslint `8.75.0`, Radix Dialog
`1.3.4`, Motion `15.0.2`, `@hookform/resolvers` `7.0.13`, Better Auth `1.7.30`,
TanStack Query `5.108.7`, Shiki `4.6.1`, `@codemirror/view` `6.44.3`, Yjs
`13.6.33`, Sentry `11.27.0`, Statsig `3.33.9`, Lucide `1.90.0`, Tabler `3.57.0`,
Wrangler `4.173.1`, `@cloudflare/vite-plugin` `1.72.2`, Electron `45.7.0`.

### Outdated or deprecated (cleaned up)

- `guides/package-versions.md` drift: CodeMirror listed `6.43.7` while
  `stack.yaml` already said `6.44.2`; Yjs listed `13.6.31`. Both now match npm.
- Under-evaluation rows were stale: Vite+ (`1.9.0` → `1.10.0`), tsrs (described
  as experimental; now RC), Oxlint (GA with type-aware rules), TanStack Start
  (now GA `1.x`), `@cloudflare/vite-plugin` v2 (described as beta; now npm
  `latest`), Cloudflare Agents SDK (`0.34.1` → `0.36.0`), Prisma 8
  (`rc.40` → `rc.43`).
- `@vitejs/plugin-react-oxc` is deprecated upstream; the integrity check now
  rejects documented installs of it.

### Held back on purpose

- pnpm `12.29.0` and `@google/design.md` `0.5.0` were held back in `3.3.0`
  because the CI workflow pinned `12.26.0` and `0.4.0`; `3.4.0` moves the
  workflow, `packageManager`, and docs to both new pins together.
- Vercel CLI `69.0.0`, `@cloudflare/vite-plugin` `2.0.3`, and `@lhci/cli`
  `0.17.0`: majors or pre-1.0 minors that need migration evidence.

## 2027 Horizon

Tracked in [under-evaluation](../../backlog/under-evaluation.md#2027-horizon)
with promotion criteria: Vite 9, Vite bundled dev mode for SSR, Rolldown 1.5
through Vite, Vitest 5.2, TypeScript 7.1, Node.js 27 (Active LTS expected
October 2027), Vercel CLI 69, pnpm 12.29, Lighthouse CI 0.17, Biome 2.6, Oxfmt
1.0, and stable tsrs.
