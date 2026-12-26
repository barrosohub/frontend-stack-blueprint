---
title: "Package Versions"
version: "4.4.1"
updated: "2026-12-26"
tier: 2
---

# Package Versions

> Versions of the npm packages for the web interface and for TypeScript servers. The crates and Rust tools
> are in the [Rust guide](../agents/rust.md). `stack.yaml` is the source of truth for both.

## Core

| Package         | Min Version | Current | Install                  |
| --------------- | ----------- | ------- | ------------------------ |
| TypeScript      | ≥7.0        | 7.0.2   | `typescript`             |
| React           | ≥19.2.9     | 19.3.1  | `react react-dom`        |
| TanStack Router | ≥1.x        | 1.171.0 | `@tanstack/react-router` |
| React Router    | ≥8.5.1      | 8.5.4   | `react-router`           |
| Vite            | ≥8.3.7      | 8.4.2   | `vite`                   |
| Vitest          | ≥5.0.5      | 5.1.2   | `vitest`                 |

## Production Reliability

| Capability              | Package                                           | Policy                                                     | Current (2026-12-11) |
| ----------------------- | ------------------------------------------------- | ---------------------------------------------------------- | -------------------- |
| E2E                     | `@playwright/test`                                | Required for user-facing deployed apps                     | 1.66.0               |
| Automated accessibility | `@axe-core/playwright`                            | Required with Playwright                                   | 4.14.1               |
| Network mocks           | `msw`                                             | Required when deterministic API scenarios apply (≥3.0)     | 3.0.10               |
| Field Web Vitals        | `web-vitals`                                      | Optional when the telemetry provider does not collect them | 6.2.3                |
| Lab performance         | `@lhci/cli`                                       | Optional CI implementation for documented budgets          | 0.16.1               |
| Component platform      | `@storybook/react-vite` + `@storybook/addon-a11y` | Optional, capability-gated (≥11.0)                         | 11.0.5               |

Playwright, axe, MSW, and performance tooling are development dependencies.
Storybook is activated only for a shared design system, reusable component
platform, or complex state matrix. See
[Production Reliability](../stack/reliability.md).

## Contract with a Rust API

| Package | Min Version | Current | Install                                                   |
| ------- | ----------- | ------- | --------------------------------------------------------- |
| Orval   | ≥8.55       | 8.55.0  | `orval`; see [React and Rust](../templates/react-rust.md) |

## Tooling

| Tool    | Policy              | Notes                                                |
| ------- | ------------------- | ---------------------------------------------------- |
| pnpm    | Priority            | ≥12.10 (`12.29.0`); provision explicitly when needed |
| Node.js | Default runtime     | 26 LTS; minimum `>=22.22`                            |
| Bun     | Alternative runtime | ≥1.0; approved runtime alternative only              |

## Quality

| Package                       | Min Version | Current  | Install                                            |
| ----------------------------- | ----------- | -------- | -------------------------------------------------- |
| Oxlint                        | ≥1.99       | 1.99.0   | `oxlint`                                           |
| `oxlint-tsgolint`             | ≥7.1        | 7.1.2000 | `oxlint-tsgolint`                                  |
| ESLint (alternative)          | ≥10.0       | 10.17.0  | `eslint`                                           |
| `@eslint/js`                  | ≥10.0       | 10.0.1   | `@eslint/js`                                       |
| `typescript-eslint`           | ≥8.0        | 8.75.0   | `typescript-eslint` (needs the TypeScript 6 alias) |
| `eslint-plugin-react-hooks`   | ≥7.0        | 7.1.1    | `eslint-plugin-react-hooks`                        |
| `eslint-plugin-react-refresh` | ≥0.5        | 0.5.8    | `eslint-plugin-react-refresh`                      |
| Prettier                      | ≥3.0        | 3.10.2   | `prettier`                                         |
| Husky                         | ≥9.0        | 9.1.7    | `husky`                                            |
| lint-staged                   | ≥17.0       | 17.7.0   | `lint-staged`                                      |

## UI

| Package        | Current | Install                                           |
| -------------- | ------- | ------------------------------------------------- |
| Base UI        | 1.9.0   | `@base-ui/react` or shadcn `--base base`          |
| Radix Dialog   | 1.3.4   | `@radix-ui/react-dialog` or shadcn `--base radix` |
| React Aria     | 1.23.0  | `react-aria-components` or shadcn `--base aria`   |
| shadcn/ui CLI  | 4.24.1  | `pnpm dlx shadcn@4.24.1 init --base base`         |
| Floating UI    | 0.27.20 | `@floating-ui/react`                              |
| Embla Carousel | 8.6.0   | `embla-carousel-react`                            |
| cmdk           | 1.1.1   | `cmdk`                                            |

## Styling

| Package        | Min Version | Current | Install                         |
| -------------- | ----------- | ------- | ------------------------------- |
| Tailwind CSS   | ≥4.x        | 4.3.5   | `tailwindcss @tailwindcss/vite` |
| clsx           | ≥2.1        | 2.1.1   | `clsx`                          |
| tailwind-merge | ≥3.0        | 3.7.3   | `tailwind-merge`                |
| Motion         | ≥15.0       | 15.0.2  | `motion`                        |

## Design Contract (provisional, optional)

| Package             | Spec    | Current (2026-12-11) | Install                   |
| ------------------- | ------- | -------------------- | ------------------------- |
| `@google/design.md` | pre-1.0 | 0.5.0                | `@google/design.md@0.5.0` |

Pin this tooling exactly while the specification is pre-1.0. Use the
cross-platform `designmd` binary and install it only when the project activates
a root `DESIGN.md`. See [DESIGN.md Design Contract](../stack/design-system.md).

## Data Access

| Package    | Min Version | Current         | Install                                 |
| ---------- | ----------- | --------------- | --------------------------------------- |
| Prisma ORM | ≥7.0        | 7.10.1 (pinned) | `prisma@^7.10.1 @prisma/client@^7.10.1` |

> **Note:** Prisma is approved only for projects that actually have
> backend, server-side, or edge runtime. Pin `^7.10.1` explicitly because
> `prisma@latest` resolves `8.0.1` (GA since `2026-12-22`), which is not yet
> promoted. Drizzle ORM
> (`1.0.0-rc.6`) remains under evaluation until it reaches v1 GA.

## Authentication

| Package     | Min Version | Current | Install                              |
| ----------- | ----------- | ------- | ------------------------------------ |
| Better Auth | ≥1.7.16     | 1.7.30  | `better-auth` (CLI: `auth` `1.7.30`) |

## Data & State

| Package         | Min Version | Current | Install                                                |
| --------------- | ----------- | ------- | ------------------------------------------------------ |
| Zustand         | ≥5.0        | 5.1.0   | `zustand`                                              |
| TanStack Query  | ≥5.60       | 5.108.7 | `@tanstack/react-query @tanstack/react-query-devtools` |
| React Hook Form | ≥7.55       | 7.93.0  | `react-hook-form`                                      |
| Zod             | ≥4.6.6      | 4.6.7   | `zod @hookform/resolvers` (`7.0.13`)                   |
| date-fns        | ≥4.1        | 4.4.0   | `date-fns`                                             |
| @date-fns/tz    | ≥1.5        | 1.5.0   | `@date-fns/tz`                                         |

> **Note:** TanStack Store (`0.11.3`, pre-1.0) is under evaluation. v1 GA triggers
> a new decision; it does not automatically replace Zustand.

## Content

| Package     | Current     | Install                                                |
| ----------- | ----------- | ------------------------------------------------------ |
| Lexical     | 0.54.0      | `lexical @lexical/react`                               |
| ProseMirror | state 1.4.4 | `prosemirror-state prosemirror-view prosemirror-model` |
| Shiki       | 4.6.1       | `shiki`                                                |

## i18n

| Package                | Min Version | Current | Install              |
| ---------------------- | ----------- | ------- | -------------------- |
| Format.js + react-intl | ≥12.0       | 12.2.3  | `react-intl@^12.2.3` |

## Observability

| Package       | Min / Policy                                       | Current                    | Install                                                      |
| ------------- | -------------------------------------------------- | -------------------------- | ------------------------------------------------------------ |
| Sentry        | ≥11.0; recommended when production error ops apply | 11.27.0                    | `@sentry/react`                                              |
| OpenTelemetry | Capability-gated distributed tracing               | API `1.10.0` / SDK `3.2.0` | `@opentelemetry/api@~1.10.0 @opentelemetry/sdk-trace@^3.2.0` |
| Statsig       | ≥3.0; capability-gated rollouts/experiments        | 3.33.9                     | `@statsig/react-bindings`                                    |

Pin `@opentelemetry/api@~1.10.0` (`>=1.10.0 <1.11.0` peer range of
`@opentelemetry/sdk-trace` `3.2.0`). Do not install all three during base
setup. Activate only the operational capability the product owns, with sampling,
privacy, retention, and cost policy.

## Advanced Capabilities (optional)

Install only the row required by an explicit product capability.

| Capability    | Package                 | Min      | Current (2026-12-11)      |
| ------------- | ----------------------- | -------- | ------------------------- |
| Markdown      | `react-markdown`        | ≥10      | 10.1.0                    |
| GFM           | `remark-gfm`            | ≥4       | 4.0.1                     |
| Sanitization  | `rehype-sanitize`       | ≥6       | 6.0.0                     |
| Data tables   | `@tanstack/react-table` | ≥9       | 9.3.1                     |
| Charts        | `recharts`              | ≥3       | 3.11.3                    |
| Diagrams      | `mermaid@^12.4.1`       | ≥12      | 12.4.1                    |
| Code editor   | `@codemirror/*`         | ≥6       | `@codemirror/view` 6.44.3 |
| Terminal UI   | `@xterm/xterm`          | ≥6       | 6.0.0                     |
| PTY host      | `node-pty`              | ≥1       | 1.1.0                     |
| Collaboration | `yjs`                   | ≥13      | 13.6.33                   |
| PDF viewing   | `pdfjs-dist`            | ≥6.2.108 | 6.5.438                   |

Install Mermaid as `mermaid@^12.4.1`: npm `latest` is 13, which removed the sandbox for untrusted diagrams.
See [Advanced Capabilities](../stack/advanced-capabilities.md) for activation
gates and security/runtime boundaries.

## Icons

| Package          | Current | Install                 |
| ---------------- | ------- | ----------------------- |
| Lucide (default) | 1.90.0  | `lucide-react`          |
| Phosphor         | 2.1.10  | `@phosphor-icons/react` |
| Tabler           | 3.57.0  | `@tabler/icons-react`   |
| Iconoir          | 7.12.2  | `iconoir-react`         |

## Deployment Targets (Cloudflare-First: Workers Static Assets is the mandatory #1 default)

| Target / Package                                   | Min Version | Current | Install                           |
| -------------------------------------------------- | ----------- | ------- | --------------------------------- |
| Cloudflare Workers / Wrangler                      | ≥4.0        | 4.173.1 | `wrangler`                        |
| Cloudflare Vite plugin                             | ≥1.0        | 1.72.2  | `@cloudflare/vite-plugin@^1.72.0` |
| Vercel CLI (explicit request only)                 | ≥68.0       | 68.6.0  | `vercel`                          |
| Electron (desktop)                                 | ≥45.0       | 45.7.0  | `electron`                        |
| Electron Forge                                     | ≥8.0        | 8.0.1   | `@electron-forge/cli`             |
| Electron auto-update, only with `electron-builder` | ≥6.0        | 6.8.11  | `electron-updater`                |
| Tauri CLI (desktop)                                | ≥2.11.1     | 2.13.0  | `@tauri-apps/cli`                 |
| PWA (`vite-plugin-pwa`)                            | ≥2.0        | 2.0.0   | `vite-plugin-pwa`                 |

## Managed Services (optional, capability-gated)

See [Managed Services](../stack/managed-services.md) and
[Cloudflare Platform Capabilities](../targets/cloudflare-platform-capabilities.md):

- **Portable GA:** Neon Postgres, Cloudflare R2, Cloudflare Turnstile, Cloudflare Images & Stream, Cloudflare AI Gateway, Cloudflare Web Analytics, Resend, Brevo, SMTP2GO
- **Cloudflare Workers GA:** Cloudflare D1, Cloudflare KV, Cloudflare Hyperdrive (Neon ↔ Workers), Durable Objects (SQLite), Queues, Workflows, Workers AI, Vectorize, AI Search, Realtime, Browser Run, Containers & Sandboxes

## Updating Versions

1. Check `stack.yaml` for current minimums
2. Run `pnpm outdated` in your project
3. Update within the validated major and record the exact tested version
4. Run tests to verify compatibility
5. If a library update breaks something, pin and report
