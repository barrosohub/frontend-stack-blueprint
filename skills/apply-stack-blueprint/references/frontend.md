<!-- Generated from stack.yaml, agent-contract.json, and profiles/. Do not edit; run pnpm generate:agents. -->

# Stack Blueprint: Frontend Guide

> Rules for projects that use the Stack Blueprint `4.5.1` (2026-12-26).
> The project's own instructions and the user's requests come first. When they
> conflict with this guide, follow them and say so.

## Before you change anything

- Inspect the consuming repository before proposing dependencies or file changes.
- Prefer the official CLI when the official docs recommend one. Before you run it, or make any non-trivial write, do an Impact Preflight: list the files it will change, the overwrite risk, and configuration conflicts. If the impact is not trivial, ask first.
- Activate only profiles and capabilities supported by explicit project evidence.
- Run the applicable project checks and the conformance checker after changes.
- Install only validated major lines and use maintained runtime releases; do not treat an unbounded latest release as compatible by default.
- When a change touches login, permissions, file uploads, secrets, payments, or personal data, review the diff for security before you finish: who can reach the code, which input they control, and which check stops them. Report the result. Use the `security-audit` skill when it is installed.
- When two goals conflict, the first one wins: safe, a complete stack at zero, the least cost and resources for the work, fast enough and measured, fewer parts, easy to leave, honest about numbers. The reasons are in https://github.com/barrosohub/stack-blueprint/blob/main/MANIFESTO.md.
- Start from the lowest total cost: no new component, then a permanent free tier, then a low fixed price. When you propose something new, name its free option, the limit that ends it, and the next price. For a new stack, show a table with each part, its cost today, its limit, its next price, and the total. Choose a paid option when it delivers more for the resources it uses. Cost never justifies data loss, a security gap, or an unmaintained dependency, and is not a reason by itself to migrate an existing project.

## Required

- Write strict TypeScript. Never use `any`; use `unknown` with type guards.
- Organize code by feature in `src/features/`, not by file type.
- Import across folders with the `@/*` alias, never with deep relative paths.
- Keep business logic in hooks and plain functions, not in components.
- Use Vite >=8 (Rolldown/Oxc) as the dev server, build tool, and plugin host and Vitest as the unit runner for every web UI; never introduce another bundler or a non-Vite meta-framework without a time-boxed waiver that records explicit developer approval.
- Prefer GA Rust/native-compiled tooling on the build and test critical path; keep pre-1.0 or beta tools under evaluation until their promotion gates pass.
- Deploy every web front-end to Cloudflare first: Workers Static Assets with Wrangler, plus @cloudflare/vite-plugin when a Worker runtime is needed, is the mandatory top-priority default target; use Cloudflare Pages only for existing projects, and Vercel, Netlify, or any other host only on explicit developer request or a recorded constraint that rules Cloudflare out.
- Write tests for hooks and utilities, and make CI run typecheck, lint, unit tests, and the production build.
- Validate external API data and public environment variables at runtime, and never put a secret in client code.
- Give every request a timeout and cancellation, and show loading, error, and retry states.
- Show a skeleton with the shape of the final content whenever the UI loads data, a list, or an API response that it does not have yet, never a spinner or an empty area. Keep the current content on screen while it refreshes.
- Meet WCAG 2.2 AA in deployed UI, with automated checks plus manual keyboard, focus, zoom, and screen-reader checks.
- Before a production release, document browser support, performance budgets (LCP ≤2.5 s, INP ≤200 ms, CLS ≤0.1 at p75), and a tested rollback.
- Ask before you install a package that is not in this guide or the layer pages.
- If the project has a root `DESIGN.md`, read it before UI work and regenerate its tokens after you change it.

## Defaults

Use these in a new project. In an existing project, keep a different choice that
works and suggest recording it as a decision, instead of migrating without being asked.

- Package manager: pnpm. Runtime: Node.js 26 LTS (22.22 at minimum). Bun is an alternative runtime, not a package manager default.
- Routing: TanStack Router. Use React Router for teams that already have it or need SSR.
- State: TanStack Query for server data and Zustand for shared client state.
- With a Rust API in the same repository: `apps/web` and `apps/api`, one origin, and Zod schemas that Orval generates from the committed `openapi.json`. Make CI fail when they are stale.
- Forms with two or more fields: React Hook Form with Zod.
- UI: Base UI through shadcn/ui before a custom component. Radix UI and React Aria are supported alternatives.
- Styling: Tailwind CSS, with `cn()` for conditional classes. Animation: Motion, imported from `motion/react`.
- Dates: date-fns, with `@date-fns/tz` for time zones.
- Relational data: Prisma 7. Login: Better Auth. Both only in a server that is already TypeScript, or in a Worker. A new backend follows the Rust guide.
- Managed services, only when needed: Neon Postgres, Cloudflare (D1, R2, KV, Hyperdrive, Turnstile, Images, Stream, AI Gateway), and Resend for email. Brevo, SMTP2GO, and Cloudflare Email Sending (beta) are supported options.
- Quality: Oxlint and Prettier in CI. ESLint with the same rules is approved without an exception. Husky and lint-staged are optional local feedback.
- React Compiler: opt in gradually after compatibility checks.

## Never

- Do not install the full catalog by default.
- Do not place secrets in the repository, a container image, a log, a generated report, or an environment variable that the client can read.
- Do not install a third-party agent skill before you scan it and read its instructions and scripts; `stack/security.md` has the command. Install a fixed commit or tag.
- Do not infer optional profiles from preference alone.
- Do not publish production source maps by default; upload them privately and remove them from public artifacts when observability requires them.
- Do not add a banned technology: any (type), redux, mobx, styled-components, emotion, css-in-js (any), jest, moment, dayjs, formik, yup, product UI class components, deep relative imports, webpack, rspack, parcel, create-react-app, next.js.

## Technologies

Install a row only when the project needs it. "Tested" is the version the blueprint
was verified with, not necessarily the newest one.

| Technology         | Range               | Tested  | When                                | Install                                                                        |
| ------------------ | ------------------- | ------- | ----------------------------------- | ------------------------------------------------------------------------------ |
| TypeScript         | `>=7.0.0 <8.0.0`    | 7.0.2   | Always                              | `typescript`                                                                   |
| React              | `>=19.2.9 <20.0.0`  | 19.3.1  | Always                              | `react react-dom`                                                              |
| Vite               | `>=8.3.7 <9.0.0`    | 8.4.2   | Always                              | `vite`                                                                         |
| Vitest             | `>=5.0.5 <6.0.0`    | 5.1.2   | Always                              | `vitest @testing-library/react @testing-library/dom @testing-library/jest-dom` |
| pnpm               | `>=12.10.0 <13.0.0` | 12.29.0 | Always                              |                                                                                |
| Oxlint             | `>=1.99.0 <2.0.0`   | 1.99.0  | Always                              | `oxlint oxlint-tsgolint`                                                       |
| Prettier           | any                 | 3.10.2  | Always                              | `prettier`                                                                     |
| TanStack Router    | `>=1.0.0 <2.0.0`    | 1.171.0 | Routing, default                    | `@tanstack/react-router @tanstack/react-router-devtools`                       |
| React Router       | `>=8.5.1 <9.0.0`    | 8.5.4   | Routing, or SSR                     | `react-router`                                                                 |
| Playwright         | `>=1.61.0 <2.0.0`   | 1.66.0  | Deployed UI                         | `@playwright/test`                                                             |
| axe for Playwright | any                 | 4.14.1  | Deployed UI                         | `@axe-core/playwright`                                                         |
| TanStack Query     | `>=5.60.0 <6.0.0`   | 5.108.7 | Server state                        | `@tanstack/react-query @tanstack/react-query-devtools`                         |
| Zod                | `>=4.6.6 <5.0.0`    | 4.6.7   | Forms and external data             | `zod @hookform/resolvers`                                                      |
| MSW                | `>=3.0.0 <4.0.0`    | 3.0.10  | Tests against APIs                  | `msw`                                                                          |
| Zustand            | `>=5.0.0 <6.0.0`    | 5.1.0   | Shared client state                 | `zustand`                                                                      |
| React Hook Form    | `>=7.55.0 <8.0.0`   | 7.93.0  | Forms                               | `react-hook-form`                                                              |
| Base UI            | any                 | 1.9.0   | UI primitives, default              | `@base-ui/react`                                                               |
| Tailwind CSS       | `>=4.0.0 <5.0.0`    | 4.3.5   | Styling                             | `tailwindcss @tailwindcss/vite`                                                |
| Motion             | `>=15.0.0 <16.0.0`  | 15.0.2  | Animation                           | `motion`                                                                       |
| date-fns           | `>=4.1.0 <5.0.0`    | 4.4.0   | Dates                               | `date-fns`                                                                     |
| Lucide             | any                 | 1.90.0  | Icons, default                      | `lucide-react`                                                                 |
| react-intl         | `>=12.0.0 <13.0.0`  | 12.2.3  | Translation                         | `react-intl@^12.2.3`                                                           |
| Lexical            | any                 | 0.54.0  | Rich text                           | `lexical @lexical/react`                                                       |
| Prisma             | `>=7.0.0 <8.0.0`    | 7.10.1  | Relational data on a server or edge | `prisma@^7.10.1 @prisma/client@^7.10.1`                                        |
| Better Auth        | `>=1.7.16 <2.0.0`   | 1.7.30  | Login                               | `better-auth`                                                                  |
| Sentry             | `>=11.0.0 <12.0.0`  | 11.27.0 | Production errors                   | `@sentry/react`                                                                |
| Storybook          | `>=11.0.0 <12.0.0`  | 11.0.5  | Shared components                   | `storybook @storybook/react-vite @storybook/addon-a11y`                        |
| Electron           | `>=45.0.0 <46.0.0`  | 45.7.0  | Desktop app                         | `electron`                                                                     |
| vite-plugin-pwa    | `>=2.0.0 <3.0.0`    | 2.0.0   | Installable or offline app          | `vite-plugin-pwa`                                                              |

Details and examples for each layer: https://github.com/barrosohub/stack-blueprint/tree/main/stack

## Profiles

- The core profile applies to every consuming project and holds only language-neutral rules.
- Every project that the blueprint supports resolves to at least one stack profile: `frontend` (TypeScript, React, Vite, Vitest) or `rust`. Every UI profile already extends `frontend`, and `rust-api` extends `rust`; select a stack profile directly only when no such profile applies. If a project uses neither stack, select no profile and follow its own instructions.
- When a new project names no language, use React with TypeScript for a web UI, and Rust for a backend, worker, command-line tool, or MCP server. TypeScript also fits the thin layer on Cloudflare Workers that serves the site, forwards `/api`, or consumes a queue. Python fits work that depends on its ecosystem, such as machine learning, but the blueprint does not support it yet: say so. Keep the stack of an existing project, including Angular, Vue, or a server in another language, and do not propose a rewrite for preference alone.
- Add a queue only when the work cannot finish inside the request. On Cloudflare use Queues for one short step and Workflows for several steps or a wait; with Postgres on a server that is always on, use apalis in Rust, which also works with SQLite, or pg-boss in an existing TypeScript server. Do not add a broker without a real case, and keep a queue that the project already has. Write each job so that it can run twice, limit its attempts and its time, send an identifier instead of the data, and alert on jobs that failed for the last time.
- Add a database only when data must live longer than the process, and keep the one that the project has. For a new one: SQLite for an API on one server with a disk that stays, D1 for code in a Cloudflare Worker, and Postgres for several servers, containers without a disk, or an extension. Use DuckDB only for analysis. Keep a small graph in tables with recursive queries.
- Do not add vector search only because the project calls a language model: first try sending the texts in the prompt, or the text search of the database. When search by meaning is needed, use pgvector in the Postgres that the project has, the exact search in SQLite (https://github.com/barrosohub/stack-blueprint/blob/main/templates/rust-sqlite-vector-search.md), or Vectorize in code that runs only in Workers. Propose Qdrant only after a measured search with filters misses its target. LanceDB and Milvus are still in test, so do not propose them: when a collection does not fit on one server, say that no choice is supported yet, and ask. Filter by customer inside the query, start without a vector index, and treat what the search finds as untrusted input.
- Browser, networked, production, component-platform, Cloudflare Worker, Electron, Tauri, PWA, design-system, and Rust API profiles are capability-gated.
- Create or enforce root DESIGN.md only when the product has explicit visual intent or source tokens.
- Record temporary exceptions as waivers with an owner, reason, and expiry date, and permanent choices as decisions with an owner, reason, and date. Banned packages accept only waivers.

| Profile                 | Use it when                                                                                                                             |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `browser-app`           | The project renders an interactive user interface in a browser.                                                                         |
| `cloudflare-worker-app` | A React app deploys static assets or an edge BFF/runtime to Cloudflare Workers.                                                         |
| `component-platform`    | The repository owns a reusable design system or a large shared component surface.                                                       |
| `core`                  | Every consuming project.                                                                                                                |
| `design-system`         | The product activates a root DESIGN.md visual identity and token source.                                                                |
| `electron-app`          | The product requires Electron desktop APIs or trusted native integrations.                                                              |
| `frontend`              | The project ships or builds a React user interface. Every UI profile extends it, so select it directly only when no UI profile applies. |
| `networked-app`         | The frontend consumes HTTP, GraphQL, realtime, or other remote data.                                                                    |
| `production-service`    | The project is deployed for real users or business operations.                                                                          |
| `pwa`                   | The product explicitly requires installability, offline behavior, or service-worker caching.                                            |
| `tauri-app`             | The product requires Tauri native desktop or mobile capabilities with a Rust backend.                                                   |

## Check the project

```sh
npx --yes --allow-git=root github:barrosohub/stack-blueprint#v4.5.1 check --project <path>
```

Add `--run` to also execute the project's typecheck, lint, unit test, and build
scripts. Without it, the score only shows that files, versions, and scripts exist.
