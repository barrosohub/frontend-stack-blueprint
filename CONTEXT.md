# Repository Context

## Current State

Stack Blueprint 4.0 (formerly Frontend Stack Blueprint) is a
documentation-and-contract repository, not an application starter. It covers the
frontend stack; a Rust backend stack is planned for 4.1.0. `stack.yaml` and `agent-contract.json` are canonical machine
surfaces; generated blocks in agent entry points must remain synchronized.

## Active Decisions

- Profiles (ADR-032): `core` is language-neutral; a **stack profile** holds the
  technology baseline of one stack (`frontend` today) and every project must resolve
  to at least one; the remaining profiles are capability-gated.
- Node.js 26 LTS is the new-project default; Node.js 24 LTS and Node.js 22.22+
  remain supported while maintained.
- TypeScript 7, React ≥19.2.9 (`19.3.1`), Vite 8, Vitest 5 (`>=5.0.5`), pnpm 12,
  and ESLint 10 form the baseline toolchain.
- Agent entry points: `AGENTS.md` is canonical; `CLAUDE.md` is the one-line `@AGENTS.md` import; the Agent-Native Contract is generated into `AGENTS.md`, `.cursor/rules/*.mdc`, `llms.txt`, and `llms-full.txt`.
- Vite-First Build Policy (ADR-030): Vite ≥8 (Rolldown + Oxc) + Vitest is the
  mandatory, top-priority build foundation; webpack, Rspack/Rsbuild, Parcel,
  Create React App, and Next.js are banned without a time-boxed waiver, and SSR
  must stay Vite-based. The Native-Speed Tooling Policy prefers GA Rust/native
  tooling and keeps pre-1.0 tools under evaluation.
- TanStack Router remains the default; React Router 8 is the alternative.
- Base UI is the default primitive base for new shadcn projects. Radix UI and
  React Aria are supported explicit alternatives.
- Zustand remains the client-state default. TanStack Store v1 will trigger a
  review rather than an automatic replacement.
- Prisma 7 (`prisma@^7.10.1`) remains the optional ORM default until Prisma 8 or
  Drizzle 1.0 reach GA.
- Workers Static Assets (`@cloudflare/vite-plugin@^1.72.0` when a Worker runtime
  applies) is the mandatory #1 deployment target for every web frontend (Cloudflare-First Deployment Policy, ADR-031); Hyperdrive,
  Turnstile, Images, Stream, AI Gateway, Web Analytics, and Workers-only
  capabilities (`targets/cloudflare-platform-capabilities.md`) are strictly
  capability-gated GA extensions. Existing Cloudflare Pages projects remain
  supported.

## Constraints

- Keep human documentation, schemas, profiles, fixtures, generated entry points,
  and version markers synchronized.
- Do not expose production source maps publicly.
- Do not add backend, observability, UI, or managed-service capabilities unless
  project evidence activates them.
- Historical changelog entries retain the versions and language of their release.

## Verification

Run `pnpm check` from a clean frozen install. The command validates schemas,
generated entry points, fixtures, conformance scenarios, evals, versions,
terminology, banned lists, frontmatter, stale references, required files, and
internal links.

Run `pnpm test:templates` after changing a template or a documented version. It
needs network access: it installs a throwaway project built from the templates and
runs its typecheck, lint, unit tests, and build.
