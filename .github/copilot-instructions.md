# GitHub Copilot Custom Instructions

> These instructions guide GitHub Copilot when working on projects that
> reference this Frontend Stack Blueprint repository.

## Stack Reference

This project follows the **Frontend Stack Blueprint** — a canonical
frontend stack for any new project. For the complete reference, see:

- Full spec: [AGENTS.md](../AGENTS.md)
- Machine-readable versions: [stack.yaml](../stack.yaml)
- Complete single-file reference: [llms-full.txt](../llms-full.txt)

## Key Rules for Copilot

1. Use TypeScript ≥7 with `strict: true` — no `any`
2. Use React ≥19.2.9 function product components; class Error Boundaries are allowed
3. Use pnpm ≥12 as the default package manager
4. Use Vite ≥8 (Rolldown + Oxc) with Node.js 26 LTS (minimum >=22.22) as the mandatory, top-priority build foundation (Vite-First Build Policy); SSR/SSG only through Vite-based frameworks; never add webpack, Rspack, Parcel, CRA, or Next.js without a recorded waiver. Follow the Native-Speed Tooling Policy: prefer GA Rust/native tooling and keep pre-1.0 tools under evaluation
5. Treat Bun ≥1 as an alternative runtime only
6. Structure by feature (`src/features/`), never by file type
7. Use `@/*` path aliases, never `../../../`
8. Use `cn()` utility for conditional Tailwind classes
9. Use React Hook Form + Zod for forms with 2+ fields
10. If the project needs ORM-backed server-side or edge relational data access, use Prisma ≥7; do not add ORM to purely static apps
11. If the project needs authentication, use Better Auth ≥1; do not assume auth is mandatory
12. If the project needs managed services, prefer Neon Postgres, Cloudflare (D1, R2, KV, Hyperdrive, Turnstile, Images/Stream, AI Gateway), and Resend by capability; do not assume they are mandatory
13. For new Cloudflare projects use Workers Static Assets (`@cloudflare/vite-plugin` + Workers-only runtime extensions in `targets/cloudflare-platform-capabilities.md` only when required); keep existing Pages projects unless migration is justified; use Vercel when explicitly requested
14. Use TanStack Query for server state
15. Use Zustand for client state (no Redux, MobX). TanStack Store remains under evaluation
16. Use Motion (import from `motion/react`) for animations
17. Use date-fns ≥4.1 + @date-fns/tz for dates and timezones (no Moment, no Day.js)
18. Use the selected Base UI/Radix/React Aria/shadcn primitives before custom components
19. Write tests with Vitest ≥5; use Playwright for critical deployed-UI journeys
20. Never install packages outside this stack without asking
21. Use [Advanced Capabilities](../stack/advanced-capabilities.md) only when an explicit product requirement activates Markdown, tables, charts, diagrams, code editing, terminal, collaboration, or PDF viewing
22. If root `DESIGN.md` exists, treat it as the provisional DESIGN.md Design Contract: read it before UI work and regenerate Tailwind tokens after intentional changes
23. Apply **Official CLI-First** when official docs recommend a CLI
24. Run **Impact Preflight** before any official CLI execution; ask confirmation if non-trivial/uncertain
25. Apply [Production Reliability](../stack/reliability.md): authoritative CI, WCAG 2.2 AA, Core Web Vitals budgets, browser matrix, preview smoke, and rollback
26. Validate public environment and API responses at runtime; use fetch cancellation/timeout and MSW degraded scenarios when networked
27. Activate Sentry, OpenTelemetry, Statsig, and Storybook only when their operational capability applies

## Universal Governance Protocol (technology-agnostic)

1. Define one source of truth for rules and versions, then follow it.
2. Keep machine-readable config and human docs synchronized.
3. Classify change impact/risk before implementation.
4. Apply **Official CLI-First** when official docs recommend a CLI.
5. Run **Impact Preflight** before any official CLI execution.
6. If Impact Preflight is non-trivial or uncertain, ask developer confirmation before running CLI.
7. Never silently remove consolidated decisions; deprecate with migration path.
8. Use explicit dates and absolute versions for temporal claims.
9. Run the applicable Production Reliability gate before merge.

## Production Reliability

- CI uses the frozen lockfile and verifies typecheck, lint, unit/integration, production build, and critical E2E.
- Accessibility targets WCAG 2.2 AA with automation plus manual evaluation.
- Field targets are LCP ≤2.5 s, INP ≤200 ms, and CLS ≤0.1 at p75 with route-aware budgets.
- Browser support defaults to Baseline Widely Available with an explicit tested matrix and fallbacks.
- Production releases define immutable identity, privacy/telemetry ownership, rollout, and rollback.

## Banned

redux, mobx, styled-components, emotion, jest, moment, dayjs,
formik, yup, product UI class components (Error Boundaries excepted), CSS-in-JS, deep relative imports,
webpack, rspack, parcel, react-scripts (CRA), next.js (non-Vite meta-framework)

<!-- BEGIN GENERATED: AGENT CONTRACT -->
## Agent-Native Contract (generated)

Blueprint `3.3.0`. Canonical machine sources:
`stack.yaml`, `agent-contract.json`, `schemas/`, and `profiles/`.

Foundations:

- Inspect the consuming repository before proposing dependencies or file changes.
- Run Impact Preflight before official CLIs or non-trivial writes.
- Activate only profiles and capabilities supported by explicit project evidence.
- Use Vite >=8 (Rolldown/Oxc) as the dev server, build tool, and plugin host and Vitest as the unit runner for every web UI; never introduce another bundler or a non-Vite meta-framework without a time-boxed waiver that records explicit developer approval.
- Prefer GA Rust/native-compiled tooling on the build and test critical path; keep pre-1.0 or beta tools under evaluation until their promotion gates pass.
- Run the applicable project checks and the conformance checker after changes.
- Install only validated major lines and use maintained runtime releases; do not treat an unbounded latest release as compatible by default.

Profile activation:

- The core profile applies to every consuming frontend project.
- Browser, networked, production, component-platform, Cloudflare Worker, Electron, Tauri, PWA, and design-system profiles are capability-gated.
- Create or enforce root DESIGN.md only when the product has explicit visual intent or source tokens.
- Document temporary exceptions with an owner, reason, and expiry date.

Prohibited behavior:

- Do not install the full catalog by default.
- Do not place secrets in client-visible environment variables or generated reports.
- Do not infer optional profiles from preference alone.
- Do not edit generated agent blocks manually; regenerate them from this contract.
- Do not publish production source maps by default; upload them privately and remove them from public artifacts when observability requires them.

Apply or audit the contract with `skills/apply-frontend-blueprint/SKILL.md` and
`node scripts/check-project-conformance.mjs --project <path> --format json`.
<!-- END GENERATED: AGENT CONTRACT -->
