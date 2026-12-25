# Stack Blueprint

> Canonical stack for any new project. Covers the frontend stack today; a Rust backend stack is planned for `4.1.0`.
> Canonical root entry point for every coding agent (Claude Code reads it through the `@AGENTS.md` import in `CLAUDE.md`).
> Cloudflare Workers Static Assets is the mandatory #1 web deployment target; Electron, Tauri, and PWA targets are optional add-ons.

## Stack (ALL frontend projects)

TypeScript ≥7 strict · React ≥19.2.9 · TanStack Router ≥1 (or React Router ≥8)
pnpm ≥12 · Node.js 26 LTS (minimum 22.22) · Bun ≥1 (runtime alternative)
Vite ≥8 (Rolldown + Oxc, mandatory top priority) · Vitest ≥5 · Playwright ≥1.61 for deployed UI · protected CI merge gate
Husky + lint-staged + ESLint + Prettier
Base UI (default) · Radix/React Aria (alternatives) · shadcn/ui · Floating UI · Embla · cmdk
Tailwind CSS ≥4 + clsx + tailwind-merge · Motion (`import from 'motion/react'`)
DESIGN.md Design Contract (provisional, optional): root DESIGN.md → generated Tailwind 4 tokens
React Hook Form + Zod · date-fns ≥4.1 (+@date-fns/tz)
Data Access (optional): Prisma ≥7
Authentication (optional): Better Auth ≥1
Managed Services (optional): Neon Postgres | Cloudflare D1/R2/KV/Hyperdrive/Turnstile/Images/Stream/AI Gateway | Resend
Zustand · TanStack Query ≥5.60 (TanStack Store remains under evaluation)
Lexical (primary) · ProseMirror (fallback) · Shiki
Advanced Capabilities (optional): Markdown · TanStack Table · Recharts · Mermaid · CodeMirror · xterm/node-pty · Yjs · PDF.js
Format.js · react-intl · Sentry / OpenTelemetry / Statsig (capability-gated)
Icons: Lucide (default) | Phosphor | Tabler | Iconoir

## Architecture (MANDATORY)

Feature-based modules · Strong typing (no `any`) · DRY · KISS · YAGNI
Composition > inheritance · Logic in hooks · Tests required (Vitest)
Protected CI required · Husky optional · React Compiler 1.x opt-in after compatibility checks
Always cn() for Tailwind classes · Always `@/*` path aliases

## Production Reliability (MANDATORY by applicable profile)

CI is authoritative: frozen lockfile · typecheck · lint · unit/integration · production build · critical E2E
WCAG 2.2 AA: axe automation + keyboard/focus/zoom/reflow + manual screen-reader journey
Field targets: LCP ≤2.5s · INP ≤200ms · CLS ≤0.1 at p75; route-aware asset budgets required
Browser target: Baseline Widely Available by default + explicit matrix and progressive enhancement
Networked UI: typed env · fetch + AbortSignal/timeout · Zod responses · MSW degraded scenarios
Production operation: preview smoke · immutable release ID · privacy policy · rollout + rollback runbook

## Vite-First Build Policy (MANDATORY, top priority)

Vite ≥8 is the dev server, build tool, and plugin host for every web UI, desktop renderer, PWA, and Cloudflare frontend · Vitest runs on the same Vite pipeline
SSR/SSG only through Vite-based frameworks (React Router 8 framework mode; TanStack Start/Void under evaluation) · no other bundler or non-Vite meta-framework without a time-boxed waiver
Native-Speed Tooling Policy: prefer GA Rust/native tooling (Rolldown, Oxc, Lightning CSS, Tailwind Oxide, pnpm 12); pre-1.0 tools (Oxfmt, tsrs, Vite+ adoption) stay under evaluation

## Cloudflare-First Deployment Policy (MANDATORY, top priority)

Every web front-end deploys to Cloudflare first: Workers Static Assets with Wrangler (`pnpm build && pnpm exec wrangler deploy`) is the mandatory #1 default target, and `@cloudflare/vite-plugin` joins Vite whenever a Worker runtime or bindings are needed
Cloudflare Pages only for existing projects · Vercel, Netlify, or any other host only on explicit developer request or a recorded constraint that rules Cloudflare out · Workers-only extensions stay capability-gated

## Universal Foundations (MANDATORY)

- ALWAYS define and honor one source of truth for rules/versions
- ALWAYS keep machine-readable manifests and human docs synchronized
- ALWAYS classify changes by impact/risk before implementation
- ALWAYS use explicit dates and absolute versions for temporal claims
- ALWAYS apply **Official CLI-First** when official docs recommend a CLI
- ALWAYS run **Impact Preflight** before any official CLI execution
- NEVER silently remove consolidated decisions — deprecate with rationale + migration path
- NEVER create multiple terms for the same rule — keep canonical terminology
- If context is ambiguous or conflicting, ASK before implementing

## Rules

- ALWAYS structure by feature (`src/features/`), NEVER by file type
- Husky + lint-staged are optional local feedback; protected CI is mandatory
- ALWAYS build web UIs with Vite ≥8 + Vitest (Vite-First Build Policy); NEVER add webpack, Rspack, Parcel, CRA, or Next.js without a recorded waiver
- ALWAYS write tests (Vitest) for hooks and utils
- ALWAYS run the applicable Production Reliability gate before merge
- ALWAYS use cn() helper for conditional Tailwind classes
- ALWAYS use path aliases (`@/*` → `src/*`), never ../../../
- ALWAYS use React Hook Form + Zod for forms with 2+ fields
- ALWAYS use the selected Base UI/Radix/React Aria/shadcn primitives before building custom
- ALWAYS use Prisma ≥7 when the project needs ORM-backed server-side or edge relational data access
- ALWAYS use Better Auth ≥1 when the project needs authentication
- ALWAYS use the managed-service defaults when the project needs them: Neon Postgres, Cloudflare (D1, R2, KV, Hyperdrive, Turnstile, Images/Stream, AI Gateway), Resend
- ALWAYS use pnpm as the default package manager unless the developer explicitly overrides it
- ALWAYS treat Bun as an alternative runtime only; it does not replace pnpm as package manager default
- ALWAYS prefer official docs-recommended CLI over manual scaffolding
- ALWAYS ask developer confirmation before running CLI when Impact Preflight is non-trivial/uncertain
- ALWAYS use TanStack Query for async/server state
- ALWAYS validate public environment and external API data at runtime
- ALWAYS cancel or safely ignore obsolete async work and provide recovery states
- ALWAYS document browser/runtime support, performance budgets, and rollback before production
- ALWAYS use Zustand for client state
- NEVER use `any` — use `unknown` + type guards
- NEVER put business logic in components — extract to hooks
- NEVER install packages outside this stack without asking
- ONLY install Advanced Capabilities when an explicit product requirement activates them
- WHEN root `DESIGN.md` exists, ALWAYS read it before UI work and regenerate tokens after intentional contract changes

## Banned

redux · mobx · styled-components · emotion · jest · moment · dayjs
formik · yup · product UI class components (Error Boundaries excepted) · CSS-in-JS · deep relative imports · webpack · rspack · parcel · react-scripts (CRA) · next.js (non-Vite meta-framework)

## Targets (optional)

Browser → default · Cloudflare Workers Static Assets → targets/cloudflare-workers-static-assets.md (mandatory #1 web deployment target)
Cloudflare Platform Capabilities (Workers-only GA) → targets/cloudflare-platform-capabilities.md
Cloudflare Pages (existing projects only) → targets/cloudflare-pages.md
Vercel (explicit request or recorded Cloudflare non-fit only) → targets/vercel.md · Electron → targets/electron.md
Tauri → targets/tauri.md · PWA → targets/pwa.md

## References

- Full spec: stack/STACK.md
- Tooling: stack/tooling.md
- Data Access: stack/data-access.md
- Authentication: stack/auth.md
- Managed Services: stack/managed-services.md
- Advanced Capabilities: stack/advanced-capabilities.md
- DESIGN.md Design Contract: stack/design-system.md
- Production Reliability: stack/reliability.md
- Frontend Security: stack/security.md
- API Boundaries: stack/api-boundaries.md
- Browser target: targets/browser.md
- Architecture: stack/architecture.md
- Build & test: stack/build-and-test.md
- Targets: targets/TARGETS.md
- Versions: stack.yaml
- New project: guides/new-project-setup.md

## Agent skills

### Issue tracker

Issues and PRDs are tracked in GitHub. See `docs/agents/issue-tracker.md`.

### Domain docs

This is a single-context repository. See `docs/agents/domain.md`.

<!-- BEGIN GENERATED: AGENT CONTRACT -->

## Agent-Native Contract (generated)

Blueprint `4.0.0`. Canonical machine sources:
`stack.yaml`, `agent-contract.json`, `schemas/`, and `profiles/`.

Foundations:

- Inspect the consuming repository before proposing dependencies or file changes.
- Run Impact Preflight before official CLIs or non-trivial writes.
- Activate only profiles and capabilities supported by explicit project evidence.
- Use Vite >=8 (Rolldown/Oxc) as the dev server, build tool, and plugin host and Vitest as the unit runner for every web UI; never introduce another bundler or a non-Vite meta-framework without a time-boxed waiver that records explicit developer approval.
- Prefer GA Rust/native-compiled tooling on the build and test critical path; keep pre-1.0 or beta tools under evaluation until their promotion gates pass.
- Deploy every web front-end to Cloudflare first: Workers Static Assets with Wrangler, plus @cloudflare/vite-plugin when a Worker runtime is needed, is the mandatory top-priority default target; use Cloudflare Pages only for existing projects, and Vercel, Netlify, or any other host only on explicit developer request or a recorded constraint that rules Cloudflare out.
- Run the applicable project checks and the conformance checker after changes.
- Install only validated major lines and use maintained runtime releases; do not treat an unbounded latest release as compatible by default.

Profile activation:

- The core profile applies to every consuming project and holds only language-neutral rules.
- Every project resolves to at least one stack profile. `frontend` (TypeScript, React, Vite, Vitest) is the only one today, and every UI profile already extends it; select it directly only when no UI profile applies.
- Browser, networked, production, component-platform, Cloudflare Worker, Electron, Tauri, PWA, and design-system profiles are capability-gated.
- Create or enforce root DESIGN.md only when the product has explicit visual intent or source tokens.
- Record temporary exceptions as waivers with an owner, reason, and expiry date, and permanent choices as decisions with an owner, reason, and date. Banned packages accept only waivers.

Prohibited behavior:

- Do not install the full catalog by default.
- Do not place secrets in client-visible environment variables or generated reports.
- Do not infer optional profiles from preference alone.
- Do not edit generated agent blocks manually; regenerate them from this contract.
- Do not publish production source maps by default; upload them privately and remove them from public artifacts when observability requires them.

Apply or audit the contract with `skills/apply-stack-blueprint/SKILL.md` and
`node scripts/check-project-conformance.mjs --project <path> --format json`.
<!-- END GENERATED: AGENT CONTRACT -->
