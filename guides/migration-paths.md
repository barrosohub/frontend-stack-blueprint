---
title: "Migration Paths"
version: "4.5.1"
updated: "2026-12-26"
tier: 2
---

# Migration Paths

> How to migrate from common legacy setups to the Stack Blueprint.

## Blueprint 4.5.0 → 4.5.1

Configurations stay valid, and the checker asks nothing new. Do these steps when you copied one of the templates:

1. **Cloudflare Queues:** add `redirect: "manual"` to `callApi`, and `409` to the temporary answers. Without the first
   one, a login page in front of the API makes messages disappear.
2. **Jobs in Rust, with Postgres or SQLite:** add the check of `attempt.current()` to the start of `handle`. Then look for
   a job that kills its worker again and again:
   `select id, attempts from apalis.jobs where attempts > max_attempts` (the table is `Jobs` in SQLite).
3. **Postgres outside your own machine:** add `sslmode=verify-full` to `DATABASE_URL` **before** you copy the new
   `src/db.rs` or `src/database.ts`, because the program does not start without it.
4. **Jobs in TypeScript:** add `batchSize`, `burstWhenBatchFull`, and the limit of `boss.stop`.
5. **SQLite:** copy `lock` and `backup` to `src/db.rs`, and take the lock in `db::connect` and in `receipts::setup`. If you
   call the old `db::backup`, it now receives the URL and a directory.
6. **pgvector with one index for all customers:** create an index for each large customer, copy the new `nearest`, and
   then drop the shared index. [The page](../templates/rust-vector-search.md#add-an-index-for-a-large-tenant) has the
   commands.
7. **Qdrant:** add `redirect(Policy::none())` to the client.
8. **All job workers:** give the container [more time to stop](../templates/rust-jobs.md#give-the-worker-time-to-stop).
9. **Repeated requests:** when a queue calls your API, check that the API saves the
   [`Idempotency-Key`](../templates/cloudflare-queues.md#what-the-api-must-do).

## Blueprint 4.4 → 4.5

Configurations for 4.0 to 4.4 stay valid, and the checker asks for nothing new.

1. **Databases and vector search:** optional. Keep the database that you have. If you use pgvector 0.8 with
   an index and a filter, check that a search returns every result that you ask for:
   [rule 3](../stack/vector-search.md#rules) explains the problem and the setting that fixes it.

## Blueprint 4.4.0 → 4.4.1

Configurations for 4.0 to 4.4.0 stay valid. **The checker now fails projects on versions with a known
security flaw.** Update them; do not add a waiver:

| Package                              | First version that passes | Fixes                                                                         |
| ------------------------------------ | ------------------------- | ----------------------------------------------------------------------------- |
| `vite`                               | `8.3.7`                   | Remote code execution through a development server that the network can reach |
| `zod`                                | `4.6.6`                   | Memory exhaustion while it validates a very large collection                  |
| `@tauri-apps/api`, `@tauri-apps/cli` | `2.11.1`                  | A remote page that can call local commands; update the `tauri` crate too      |
| `wrangler`                           | `4.59.1`                  | Command injection in `wrangler pages deploy`                                  |
| `@cloudflare/vite-plugin`            | `1.6.0`                   | Secrets served by the development server (a warning)                          |

Vite 8.1.7 and 8.2.5 also have the fix, but the checker accepts only 8.3.7 or later.

The checker does not read these, so check them yourself: `better-auth` ≥1.7.16, `react-router` ≥8.5.1,
`pnpm` ≥12.10.0, `pdfjs-dist` ≥6.2.108, and `prosemirror-view` ≥1.42.3.

1. **TLS in Rust:** change `tls-rustls` to `tls-rustls-aws-lc-rs` in sqlx, and `tokio-comp` to `tokio` in
   apalis-postgres. For openidconnect, follow [Login](../stack/rust.md#login). Then
   `cargo tree --invert ring` must find nothing, even if `Cargo.lock` still lists it, and you can copy the `ring` ban of the template's
   `deny.toml`. The reason is the
   [post-quantum key exchange](../stack/security.md#post-quantum-key-exchange).
2. **Rust templates:** new projects follow steps and `diff` blocks that CI applies as written. An existing project
   has nothing to change. If yours copied the job worker, check that the `Dockerfile` also copies the
   `worker` binary.
3. **Lint before a commit:** add `--no-error-on-unmatched-pattern` to `oxlint --fix` in lint-staged. Without
   it, a commit with only ignored files fails.
4. **Checker command:** npm 12 needs `--allow-git=root`, as the [guide](agent-consumption.md) shows.

## Blueprint 4.3 → 4.4

Configurations for 4.0 to 4.3 stay valid, and the checker asks for nothing new.

1. **Linter:** Oxlint is the new default. A project on ESLint may stay there. To move, follow the
   [steps in the template](../templates/oxlint.config.md#move-from-eslint).
2. **Cloudflare compatibility date:** if you copied `wrangler.jsonc` from the Rust templates of 4.2 or
   4.3, change `compatibility_date` from `2026-12-24` to `2026-12-06`. The pinned Wrangler cannot start
   with the old one.
3. **Queues and background jobs:** optional. Keep the queue that you have. The
   [rules](../stack/messaging.md#rules) are worth a check in any project with background work: a job that
   can run twice, a limit for retries, and an alert for the jobs that failed.
4. **Checker command:** the `npx` command in older documents ran the newest code. Name a release in it,
   as the [guide](agent-consumption.md) shows.

## Blueprint 4.2 → 4.3

Configurations for 4.0 to 4.2 stay valid, and no default changed.

1. **React and a Rust API in one repository:** follow the [template](../templates/react-rust.md). To move
   an existing project, start with the generated schemas, and replace the types written by hand one
   screen at a time.
2. **Projects that started from the Rust template:** the title and the author in `openapi.json` came
   from a library. Copy `Document` from [`src/lib.rs`](../templates/rust-api.md) and update the file. The
   example route now lives under `/api`; you do not have to move yours.
3. **ESLint:** if you generate schemas, ignore `src/shared/api/generated/`.

## Blueprint 4.1 → 4.2

Configurations for 4.0 and 4.1 stay valid, and no default of a frontend project changed.

1. **Rust projects:** select `rust` for a tool, an MCP server, or a library, and
   `rust-api` for an HTTP API. Follow [`agents/rust.md`](../agents/rust.md), and start
   from the [API template](../templates/rust-api.md). A Tauri app keeps `tauri-app`.
2. **Loading states:** a skeleton is now required while the UI loads data that it does
   not have yet. Replace spinners and blank areas as you change those screens; see the
   [template](../templates/loading-skeleton.md). The checker does not verify this rule.
3. **Threat model:** projects with `production-service` get a warning until they have a
   [`THREAT-MODEL.md`](../templates/threat-model.md). The score does not change.
4. **Security review:** changes to login, permissions, uploads, secrets, payments, or
   personal data need a [review of the diff](security-review.md).
5. **Installed skill:** run the `npx skills add` command again, because the skill now
   carries the Rust guide too.

## Blueprint 4.0 → 4.1

Configurations for 4.0 stay valid.

1. **Agent instructions:** if your project imports the blueprint's root `AGENTS.md` or
   copied `.cursor/rules/stack-blueprint.mdc`, use `agents/frontend.md` instead. The
   root `AGENTS.md` is now only for maintainers of the blueprint.
2. **Permanent choices:** move waivers that you keep renewing on purpose to `decisions`.
3. **Placeholder scripts:** replace required scripts such as `echo ok` with real ones.
4. **CI:** you can drop the clone and run
   `npx --yes --allow-git=root github:barrosohub/stack-blueprint#v4.5.1 check --project .`.
5. **Lint, optional:** add `stack-blueprint/eslint` from the
   [ESLint template](../templates/eslint.config.md).

## Blueprint 3.4 → 4.0

No technology changes. The project is now called Stack Blueprint, and the React and
Vite baseline moved from the `core` profile to the new `frontend` profile.

1. **Configuration:** set `blueprint_version` to `"4.0.0"` in `blueprint.config.json`.
   The 4.0 checker does not run against 3.x configurations.
2. **Profiles:** UI profiles (`browser-app`, `networked-app`, `component-platform`,
   `design-system`, `cloudflare-worker-app`, `electron-app`, `tauri-app`, `pwa`)
   already include `frontend`, so keep them as they are. If you selected only `core`
   or `production-service`, add `frontend`.
3. **Waivers:** nothing to do. IDs such as `core.react` still work for the requirements
   that moved to `frontend.*`. Use the new IDs in new waivers. `core.no-banned-packages`
   did not change.
4. **Reports:** scripts that read the JSON report must expect `frontend.*` instead of
   `core.*` for the moved requirements.
5. **Type checking:** if your `typecheck` script is `tsc --noEmit` and the root
   `tsconfig.json` only holds project references, change it to `tsc -b`. The old
   command checked nothing, so hidden type errors may surface.
6. **Paths:** replace `skills/apply-frontend-blueprint` with
   `skills/apply-stack-blueprint`, and `.cursor/rules/frontend-stack-blueprint.mdc`
   with `.cursor/rules/stack-blueprint.mdc`.
7. **Links:** update `$schema` and repository URLs to `barrosohub/stack-blueprint`.
   GitHub redirects the old ones.

## Blueprint 3.2 → 3.3

1. **Vite-First Build Policy:** confirm Vite ≥8 is the only bundler and Vitest
   the unit runner. Remove `webpack`, `@rspack/*`, `@rsbuild/core`, `parcel`,
   `react-scripts`, and `next` direct dependencies, or record a time-boxed
   `core.no-banned-packages` waiver with explicit developer approval.
2. **Native-Speed Tooling Policy:** remove `@vitejs/plugin-react-oxc` in favor
   of `@vitejs/plugin-react` 6 (Oxc-based) and drop any esbuild minifier
   override so Vite 8 uses Oxc and Lightning CSS.
3. **Patch refresh:** follow [package-versions.md](package-versions.md) (Vite
   `8.4.2`, React Router `8.5.4`, Playwright `1.66.0`, MSW `3.0.10`, and the rest).

## Blueprint 3.0 → 3.1

Blueprint `3.1.0` (`2026-12-06`) is **fully additive and backward-compatible** for
existing `3.0.0` projects (same major line in `check-project-conformance.mjs`):

1. **No forced changes for non-Cloudflare apps:** Static browser apps, Vercel,
   Electron, Tauri, and PWA projects require zero changes (`blueprint_version`
   can stay `"3.0.0"` or be updated to `"3.1.0"`).
2. **Cloudflare Workers projects (optional upgrades):**
   - Enable [`profiles/cloudflare-worker-app.json`](../profiles/cloudflare-worker-app.json)
     in `blueprint.config.json` and define `"deploy": "wrangler deploy"` and
     `"preview": "wrangler preview"` scripts (`templates/wrangler.jsonc.md`).
   - Add `@cloudflare/vite-plugin@^1.72.0` when uniting Vite 8 with a Worker
     API/BFF runtime and local OpenTelemetry traces.
   - Adopt **Hyperdrive** (`targets/cloudflare-workers-static-assets.md` /
     `stack/data-access.md`) when Workers access Neon Postgres via Prisma 7,
     and **Turnstile** with mandatory server `siteverify` for public forms.
   - Use **Worker Previews** protected by **Cloudflare Access** for staging
     smoke tests and review [targets/cloudflare-platform-capabilities.md](../targets/cloudflare-platform-capabilities.md)
     before activating Durable Objects SQLite, Queues, Workflows, AI Gateway,
     Realtime, Browser Run, or Containers.

## Blueprint 2.0 → 3.0

When upgrading an existing Blueprint 2.0 project to 3.0.0 (`2026-12-06`):

1. **Runtime & package manager:** Move default CI and `.nvmrc` to **Node.js 26 LTS** (minimum `>=22.22.0` remains supported) and upgrade `pnpm` to **≥12** (`12.29.0` in `packageManager` and `pnpm/action-setup` `v6.1.1`).
2. **React & TypeScript types:** Ensure React is **≥19.2.9** (`19.3.1` current GA; `19.2.9`+ patches RSC `CVE-2026-126187`, `GHSA-xqc2-xf4c-x3h3`, and `GHSA-h3gv-c5rc-p453`). Replace deprecated global `JSX.Element` component return annotations with `React.JSX.Element` (or omit when inferred).
3. **Vitest 5 & Testing Library:** Upgrade to **Vitest ≥5.0.5** (`5.1.2` GA; patches `CVE-2026-112948`). Replace `vite-tsconfig-paths` in `vitest.config.ts` with Vitest 5's built-in `resolve: { tsconfigPaths: true }`. Upgrade `@testing-library/jest-dom` to **8.0.0** and install peer `@testing-library/dom` (`^10.4.2`).
4. **MSW 3:** Upgrade `msw` to **≥3.0** (`3.0.9`) and re-verify browser/node worker setup against the MSW v3 release notes (`templates/vitest.config.md` / `stack/build-and-test.md`).
5. **ESLint flat config:** Migrate `tseslint.config(...)` helpers in `eslint.config.ts` to ESLint 10's standard `defineConfig(...)` from `"eslint/config"` (`templates/eslint.config.md`).
6. **Zod 4 idioms:** Replace Zod v3 `.email()` / `.url()` method chains, `{ message: ... }`, and `.flatten()` calls with Zod 4 top-level `z.email()`, `z.url()`, `{ error: ... }`, and `z.flattenError(result.error)` (`templates/zod-form-example.md`, `templates/env-contract.md`).
7. **GA major bumps (when capability is enabled):**
   - `motion` **≥15.0.1** (`import from 'motion/react'`)
   - `storybook` **≥11.0.2** (`component-platform` profile)
   - `@tanstack/react-table` **≥9.3.1**, `mermaid` **≥12.4.1**, `react-intl` **≥12.2.3**, `@sentry/react` **≥11.23.0**
   - `electron` **≥45** (`45.6.1`), `@electron-forge/cli` **8.0.1** (use `release` workflows), and `vite-plugin-pwa` **≥2.0** (`2.0.0`, prefer `registerType: "prompt"`)
8. **Version pins to preserve:** Keep explicit `prisma@^7.10.1` / `@prisma/client@^7.10.1` (because npm `prisma@latest` points to Prisma 8, not yet promoted) and `@opentelemetry/api@~1.10.0` (peer range of `@opentelemetry/sdk-trace` 3.2.0, which replaces the deprecated `@opentelemetry/sdk-trace-web`).
9. **Conformance & profiles:** Update `blueprint.config.json` `blueprint_version` to `"3.0.0"`. Opt into `tauri-app` or `design-system` profiles only when active, and re-run `node scripts/check-project-conformance.mjs --project <path> --format json`.

## Blueprint 1.9 → 2.0

1. Upgrade the runtime to Node.js 24 LTS, or at minimum Node.js 22.22.
2. Pin `"packageManager": "pnpm@11.18.0"` and provision pnpm explicitly when
   Corepack is unavailable.
3. Upgrade TypeScript to 7, remove `baseUrl`, remove redundant `DOM.Iterable`,
   and use explicit ambient `types`.
4. Upgrade React to at least 19.2.7 before selecting React Router 8.
5. Upgrade Vite to 8 and `@vitejs/plugin-react` to 6. Replace duplicate aliases
   with Vite's `resolve.tsconfigPaths: true`.
6. Keep production source maps private: upload hidden maps to monitoring in CI
   and remove them from the published artifact.
7. Upgrade Vitest to 4, Playwright to 1.62, ESLint to 10, and pnpm to 11.18;
   run every clean-install quality gate before merging.
8. Existing Radix UI projects may stay on Radix. For new shadcn projects, declare
   Base UI with `--base base`; never silently regenerate an existing component set.
9. Prisma users must adopt the Prisma 7 ESM-first generator, explicit output,
   driver adapter, and `prisma.config.ts` environment loading.
10. Existing Cloudflare Pages sites may remain on Pages. Every new web front-end
    deploys to Workers Static Assets, the mandatory #1 default; migrate only through a parallel preview and
    tested rollback.

Do not combine all application migrations into an unreviewed dependency bump.
Land runtime/config prerequisites first, then tools, then optional capability changes.

## From Create React App (CRA) → Vite

1. Remove `react-scripts`: `pnpm remove react-scripts`
2. Install Vite: `pnpm add -D vite@^8.4.2 @vitejs/plugin-react`
3. Create `vite.config.ts` (see [templates/vite.config.md](../templates/vite.config.md))
4. Move `public/index.html` → `index.html` (root)
5. Add `<script type="module" src="/src/main.tsx"></script>` to `index.html`
6. Update `package.json` scripts:
   ```json
   {
     "dev": "vite",
     "typecheck": "tsc -b",
     "lint": "oxlint --deny-warnings",
     "build": "vite build",
     "preview": "vite preview"
   }
   ```
7. Remove CRA-specific env vars (`REACT_APP_` → `VITE_`)

## From webpack / Rspack / Parcel → Vite

1. Scaffold a reference app with `pnpm create vite@9.4.0 ref --template react-ts`
   and compare `vite.config.ts` and `index.html`.
2. Remove the old bundler, its CLI, dev server, and loaders/plugins.
3. Move the HTML entry to the root `index.html` with a module script tag.
4. Replace loaders with Vite-native handling (CSS, assets, JSON, Wasm) and
   plugins (`@vitejs/plugin-react`, `@tailwindcss/vite`).
5. Rename `process.env.*` client variables to `import.meta.env.VITE_*`.
6. Replace aliases with `resolve.tsconfigPaths: true` or subpath imports.
7. Run typecheck, lint, Vitest, `vite build`, and E2E before removing the old
   pipeline.

## From Next.js → Vite

1. Classify the app: client-rendered pages become a Vite SPA with TanStack
   Router or React Router; real SSR/SSG needs become React Router 8 framework
   mode (Vite-based).
2. Move route files to the chosen router and replace `next/link`, `next/image`,
   and `next/navigation` with router and platform equivalents.
3. Move API routes to a Worker/BFF (`@cloudflare/vite-plugin`) or the existing
   backend; keep `fetch` + Zod boundaries.
4. Replace `NEXT_PUBLIC_*` with `VITE_*` and re-check the CSP.
5. Migrate behind a parallel preview with tested rollback; keep a time-boxed
   waiver only while the migration runs.

## From Jest → Vitest

1. Remove Jest: `pnpm remove jest @types/jest ts-jest`
2. Install Vitest: `pnpm add -D vitest`
3. Create `vitest.config.ts` (see [templates/vitest.config.md](../templates/vitest.config.md))
4. Update test files: replace `jest.fn()` → `vi.fn()`, `jest.mock()` → `vi.mock()`
5. Most `expect` matchers work identically
6. Update `package.json`: `"test:unit": "vitest run"`

## From Redux → Zustand + TanStack Query

1. Identify state types: server state vs client state
2. **Server state** (API data) → migrate to TanStack Query
3. **Client state** (UI, preferences) → migrate to Zustand
4. Migrate one slice at a time
5. Remove Redux after full migration

## From styled-components / Emotion → Tailwind CSS

1. Install Tailwind: `pnpm add -D tailwindcss @tailwindcss/vite`
2. Install utilities: `pnpm add clsx tailwind-merge`
3. Create cn() helper (see [templates/cn-utility.md](../templates/cn-utility.md))
4. Migrate components one by one:
   - Replace `styled.div` → JSX with `className={cn(...)}`
   - Replace theme tokens → Tailwind utility classes
5. Remove styled-components/Emotion after full migration

## From Moment.js → date-fns

1. Install: `pnpm add date-fns`
2. Replace imports:
   - `moment()` → `new Date()`
   - `moment().format('YYYY-MM-DD')` → `format(new Date(), 'yyyy-MM-dd')`
   - `moment().add(7, 'days')` → `addDays(new Date(), 7)`
3. For timezones: `pnpm add @date-fns/tz` and use `TZDate`
4. Remove Moment: `pnpm remove moment`

## From chrono → jiff (Rust)

1. Install: `cargo add jiff@1 --features serde`
2. Replace the types:
   - `DateTime<Utc>` → `Timestamp`
   - `DateTime<Tz>` → `Zoned`
   - `NaiveDate` and `NaiveDateTime` → `civil::Date` and `civil::DateTime`
   - `Utc::now()` → `Timestamp::now()`
3. In sqlx, turn off the `chrono` feature and use the types of `jiff-sqlx`
4. Remove chrono with `cargo remove chrono`, and check what still brings it with `cargo tree --invert chrono`

A library that has chrono in its public types needs a waiver, with an owner and a date.

## From Formik → React Hook Form + Zod

1. Install: `pnpm add react-hook-form zod @hookform/resolvers`
2. Replace Formik components:
   - `<Formik>` → `useForm()`
   - `<Field>` → `register()`
   - `validationSchema` (Yup) → `resolver: zodResolver(schema)`
3. Migrate one form at a time
4. Remove Formik: `pnpm remove formik yup`

## From Cypress → Playwright

1. Preserve the stable Cypress suite while creating `playwright.config.ts` from
   [the template](../templates/playwright.config.md)
2. Migrate the smallest critical journey first and run it against the production build
3. Replace implementation selectors with role, label, and visible-name locators
4. Add Chromium, Firefox, and WebKit according to the documented browser target
5. Add axe checks and retain traces on first CI retry
6. Remove Cypress only after equivalent critical coverage passes reliably

## From Ad Hoc fetch/Axios Calls → Typed API Boundary

1. Inventory base URLs, headers, timeouts, retries, errors, and response assumptions
2. Create `src/shared/api/request.ts` from
   [templates/api-client.md](../templates/api-client.md)
3. Add Zod schemas at each external response boundary
4. Move caching, invalidation, and mutation lifecycle to TanStack Query
5. Add MSW scenarios for success, latency, cancellation, authorization, rate limit,
   server failure, and malformed payloads
6. Migrate one feature at a time; remove the old client only when no call sites remain

## From Raw import.meta.env → Typed Environment Contract

1. Inventory every environment variable and classify public versus server-only
2. Remove secrets from all `VITE_*` variables and rotate any previously exposed value
3. Create `src/config/env.ts` from
   [templates/env-contract.md](../templates/env-contract.md)
4. Replace feature-level `import.meta.env` reads with the typed `env` export
5. Add safe names/examples to `.env.example` and validate each deployment environment

## From Pre-Commit-Only Checks → Production CI

1. Keep Husky for local speed and add the
   [GitHub Actions CI baseline](../templates/github-actions-ci.md)
2. Make clean frozen install, typecheck, lint, unit/integration, and production build required
3. Add critical Playwright/accessibility journeys for deployed UI
4. Define route performance budgets and dependency review
5. Protect the default branch and preserve failure reports/traces
6. Add preview smoke, immutable release identity, rollout, and rollback before launch

## From “Modern Browsers” → Explicit Support Contract

1. Use Baseline Widely Available as the initial platform policy
2. Compare it with product analytics, contracts, WebViews, and assistive-technology needs
3. Document actual browser families/versions and the Playwright/runtime matrix
4. Add feature detection, progressive enhancement, fallbacks, and tests for exceptions
5. Review the policy on a scheduled cadence and before removing support

## Migration Strategy

1. **One thing at a time** — migrate one technology per sprint
2. **Tests first** — ensure tests exist before migrating
3. **Feature by feature** — migrate feature modules individually
4. **Kill the old** — remove old dependencies after migration complete
