---
title: "New Frontend Project"
version: "4.6.0"
updated: "2026-12-26"
tier: 2
---

# New Frontend Project

> Step-by-step guide to start a React app with the Stack Blueprint.

## Which project?

| You are building                                                    | Start here                                                  |
| ------------------------------------------------------------------- | ----------------------------------------------------------- |
| A web interface                                                     | This page                                                   |
| An API, or a job worker                                             | [Rust API template](../templates/rust-api.md)               |
| A React app and its Rust API, in one project                        | [React and Rust template](../templates/react-rust.md)       |
| An MCP server                                                       | [Rust MCP template](../templates/rust-mcp.md)               |
| A command-line tool or a library                                    | [Rust guide](../agents/rust.md), with the `rust` profile    |
| A backend that has a [reason for Go](../rationale/why-go-second.md) | [Go API template](../templates/go-api.md)                   |
| A model or a data pipeline in Python                                | Not supported yet: see the [roadmap](../backlog/ROADMAP.md) |

## Prerequisites

- **Node.js 26 LTS** (minimum 22.22)
- `pnpm` ≥12.10 as the default package manager
- Bun is optional and runtime-only; Node.js remains the default runtime

## Step 1: Scaffold with Vite (mandatory)

Vite is the mandatory, top-priority build foundation (Vite-First Build Policy).
Do not scaffold with Create React App, Next.js, webpack, Rspack, or Parcel.

```bash
node --version  # Verify >=22.22
# If Corepack is available: corepack use pnpm@12.29.0
# Otherwise use the official pnpm installer or: npm install -g pnpm@12.29.0
pnpm --version
pnpm create vite@9.4.0 my-project --template react-ts
cd my-project
pnpm install
git init
pnpm pkg set packageManager=pnpm@12.29.0
```

Create `.nvmrc` with a maintained Node.js release, such as `26`. CI reads this file, and it reads the
version of pnpm from `packageManager`, so neither is written twice.

## Step 2: Keep the Core Small

```bash
# The Vite template owns React, TypeScript, and Vite. Add only the packages
# activated by explicit project evidence. Typical core quality packages:
pnpm add -D vitest@^5.1.2 oxlint@^1.99.0 prettier@^3.10.2
```

Routing, server/client state, UI primitives, forms, timezone handling,
animation, icons, and advanced surfaces are capability choices. Select their
validated versions from `stack.yaml`; do not install the whole catalog.

## Step 3: Quality Gate

```bash
# Oxlint + Prettier
pnpm add -D oxlint@^1.99.0 oxlint-tsgolint@^7.1.2000 prettier@^3.10.2 "stack-blueprint@github:barrosohub/stack-blueprint#v4.6.0"

# Husky + lint-staged. Husky needs the `git init` of step 1.
pnpm add -D husky@^9.1.7 lint-staged@^17.7.0
pnpm exec husky init
printf "pnpm exec lint-staged\n" > .husky/pre-commit
```

Add to `package.json`:

```json
{
  "lint-staged": {
    "*.{ts,tsx}": [
      "oxlint --fix --no-error-on-unmatched-pattern",
      "prettier --write"
    ],
    "*.{json,md,css}": ["prettier --write"]
  }
}
```

Delete the `.oxlintrc.json` that Vite created, and add `oxlint.config.ts` from the
[Oxlint template](../templates/oxlint.config.md). In a monorepo, read the note in the
[Husky template](../templates/husky-setup.md) first.

## Step 4: Configure TypeScript

```bash
pnpm add -D typescript@^7.0.2 @types/node@^26.6.12
```

Type-check with `tsc -b`, never `tsc --noEmit`, because the root
config only holds project references.

See [templates/tsconfig.json.md](../templates/tsconfig.json.md) — ensure `strict: true` and path aliases.

## Step 5: Configure Vite

```bash
pnpm add tailwindcss@^4.3.5 @tailwindcss/vite@^4.3.5
```

See [templates/vite.config.md](../templates/vite.config.md) — enable tsconfig
paths, the React plugin, and the Tailwind plugin.

## Step 6: Configure Vitest

```bash
pnpm add -D vitest@^5.1.2 @testing-library/react@^16.3.3 @testing-library/dom@^10.4.2 @testing-library/jest-dom@^8.0.0 jsdom@^31.3.0
```

See [templates/vitest.config.md](../templates/vitest.config.md).

## Step 7: Create cn() Utility

Projects with Tailwind need this helper. With shadcn/ui (step 10), use the
[one-line version](../templates/cn-utility.md#with-shadcnui) instead. Otherwise:

```bash
pnpm add clsx@^2.1.1 tailwind-merge@^3.7.3
```

Create `src/shared/utils/cn.ts`:

```typescript
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
```

## Step 8: Set Up Project Structure

```
src/
  app/
    App.tsx
    app.css
  config/
    env.ts              # Typed public environment contract
  features/           # Feature modules (co-located)
  shared/
    api/                # Network boundary (when applicable)
    components/       # Shared UI components
    hooks/            # Shared hooks
    utils/
      cn.ts           # cn() utility
    types/            # Global types
  main.tsx
e2e/                    # Critical Playwright journeys
```

The sample files of Vite break three rules of the linter, so the first commit would fail. Delete `src/App.tsx`,
`src/App.css`, `src/index.css`, and `src/assets/`, and start with these:

```tsx
// src/main.tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@/app/App";
import "@/app/app.css";

const root = document.getElementById("root");
if (!root) throw new Error("index.html has no #root element");

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

```tsx
// src/app/App.tsx
export function App(): React.JSX.Element {
  return <h1 className="text-2xl font-semibold">My project</h1>;
}
```

```css
/* src/app/app.css */
@import "tailwindcss";
```

See [guides/project-structure.md](project-structure.md) for full details.

## Step 9: Official CLI-First + Impact Preflight

Before running any official CLI, apply this mandatory checklist:

1. Confirm the official docs recommend the CLI for setup/installation
2. Identify files likely to be created/modified
3. Evaluate overwrite risk on existing files/config
4. Evaluate structural conflicts with blueprint architecture rules
5. Evaluate compatibility with current scripts/tooling config
6. If impact is non-trivial or uncertain, ask developer confirmation first

## Step 10: shadcn/ui (Recommended)

Use the official CLI for baseline setup. Do not manually recreate base
files the CLI already generates.

```bash
pnpm dlx shadcn@4.24.1 init --base base
pnpm dlx shadcn@4.24.1 add button input dialog
```

## Step 11: DESIGN.md Design Contract (Optional, Provisional)

Activate this step only when the product has an agreed visual identity, needs
cross-screen consistency, or will use agents to generate and modify UI.

1. Copy [the example contract](../templates/DESIGN.example.md) to the project
   root as `DESIGN.md`.
2. Replace the starter narrative and tokens with product-approved direction.
3. Pin the pre-1.0 CLI exactly:

```bash
pnpm add -D @google/design.md@0.5.0
```

4. Add scripts to `package.json`:

```json
{
  "scripts": {
    "design:lint": "designmd lint DESIGN.md",
    "design:tokens": "designmd export --format css-tailwind DESIGN.md > src/app/design-tokens.css",
    "design:check": "pnpm design:lint && pnpm design:tokens && git diff --exit-code -- src/app/design-tokens.css"
  }
}
```

5. Generate and import the Tailwind 4 tokens:

```bash
pnpm design:lint
pnpm design:tokens
```

```css
/* src/app/app.css */
@import "tailwindcss";
@import "./design-tokens.css";
```

Do not ship the example unchanged or hand-edit the generated token file. See
[stack/design-system.md](../stack/design-system.md) for precedence, agent rules,
CI guidance, and the pre-1.0 stability policy.

## Step 12: Configure Production Reliability

Apply the profiles in [stack/reliability.md](../stack/reliability.md).

### Typed Environment

Create `src/config/env.ts` from
[templates/env-contract.md](../templates/env-contract.md). Every `VITE_*` value
is public client configuration and MUST NOT contain a secret.

### E2E and Accessibility

For every user-facing deployed application:

```bash
pnpm add -D @playwright/test@^1.66.0 @axe-core/playwright@^4.14.1
pnpm exec playwright install
```

Copy [templates/playwright.config.md](../templates/playwright.config.md), define
the browser/runtime matrix, and add the critical journeys before launch.

### Network Contract Mocks

When the project consumes an API:

```bash
pnpm add -D msw@^3.0.10
```

Create the typed fetch boundary from
[templates/api-client.md](../templates/api-client.md) and reuse MSW handlers for
success, latency, cancellation, authorization, rate limit, server failure, and
malformed-payload scenarios.

### CI, Security, and Performance

- Start from [templates/github-actions-ci.md](../templates/github-actions-ci.md)
- Add [templates/dependabot.yml.md](../templates/dependabot.yml.md)
- Protect the default branch with applicable required checks
- Keep the Betterleaks job of the template, and enable Dependabot, Dependency Review, CodeQL, and GitHub secret scanning where available
- Pin Actions to verified full commit SHAs with minimum permissions
- Complete [templates/performance-budgets.md](../templates/performance-budgets.md)
- Document browser support using [targets/browser.md](../targets/browser.md)
- Define preview smoke, release identity, rollout, and rollback before production

## Step 13: Verify Setup

Copy the `scripts` from the [CI template](../templates/github-actions-ci.md#required-package-scripts) to `package.json`.
Create `blueprint.config.json` with the [profiles of your project](agent-consumption.md#apply-to-a-repository). Then:

```bash
pnpm typecheck   # Whole-project typecheck
pnpm lint        # Zero lint warnings/errors
pnpm test:unit   # Unit and integration tests
pnpm build       # Production artifact
pnpm test:e2e    # Critical journeys against the artifact
pnpm exec stack-blueprint check --project .   # Compare the project with its profiles
```

## Step 14: If the Project Needs Authentication

With a Rust API, the API owns the login: follow [Login](../stack/rust.md#login) and skip this step.

In a TypeScript server or a Worker, use Better Auth as the default auth layer only when the project needs login/session management.

- See [stack/auth.md](../stack/auth.md) for the canonical auth rules
- Install `better-auth` with `pnpm add better-auth@^1.7.30` only in projects that actually need authentication
- Better Auth requires a server-side runtime/auth handler; do not add it to purely static apps
- If client and server are separate, install Better Auth in both parts as directed by the official docs
- Apply **Official CLI-First + Impact Preflight** before any Better Auth CLI command

## Step 15: If the Project Needs Data Access / ORM

With a Rust API, the database is behind the API: follow the [Postgres template](../templates/rust-postgres.md) and
skip this step.

In a TypeScript server or a Worker, use Prisma only when the project has backend, server-side, or edge runtime and actually needs ORM-backed relational data access.

- See [stack/data-access.md](../stack/data-access.md) for the canonical data-access rules
- Install Prisma with `pnpm add prisma@^7.10.1 @prisma/client@^7.10.1` only when the project has trusted runtime for relational data access
- Do NOT add Prisma to purely static frontend apps
- If the project pairs Prisma with Cloudflare D1, follow the official Prisma + D1 guide and do not assume `prisma migrate dev` as the default workflow
- Apply **Official CLI-First + Impact Preflight** before Prisma CLI commands that initialize schema, generate clients, or alter database state

## Step 16: If the Project Needs Managed Services

Use managed services only when the project actually needs database, object storage, media, bot protection, AI gateway, or email delivery capabilities.

- See [stack/managed-services.md](../stack/managed-services.md) for the canonical provider rules
- Use Neon when the project needs managed Postgres (add **Cloudflare Hyperdrive** when connecting from Cloudflare Workers)
- Use Cloudflare D1 when the project needs Cloudflare-native serverless SQL and SQLite semantics are acceptable
- Use Cloudflare R2 when the project needs object storage (use **Cloudflare Images** or **Cloudflare Stream** when edge media transformation or adaptive video streaming is needed)
- Use Cloudflare KV when the project needs key-value storage for read-heavy or eventually consistent workloads; use **Durable Objects (SQLite)** for strongly consistent edge state or real-time collaboration
- Use **Cloudflare Turnstile** (with mandatory server `siteverify`) when public forms or auth endpoints need privacy-first bot protection
- Use **Cloudflare AI Gateway** on a trusted BFF/Worker when the app calls LLMs or Workers AI so API keys never reach the browser
- Use Resend when the project sends email, or another provider that [fits the need better](../stack/email.md)
- Keep provider SDKs, service tokens, and privileged operations out of the base frontend install unless the capability is in scope
- D1, KV, R2, Hyperdrive, AI Gateway, and Workers runtime extensions should only be added when the project also has Functions, Workers, or another server-side/edge runtime surface
- Apply **Official CLI-First + Impact Preflight** before Neon, Prisma, or Wrangler commands that modify infrastructure or schema

## Step 17: If the Project Needs Bun Runtime

- Bun is approved as an alternative runtime only; Node.js remains the default runtime baseline
- Keep `pnpm` as the package manager even when the runtime is Bun
- Validate CLI, dependency, and deployment compatibility before switching runtime assumptions
- See [stack/tooling.md](../stack/tooling.md) for the canonical tooling policy

## Step 18: If the Project Needs Advanced Capabilities

Do not add workbench-style dependencies during the base setup. If the product
explicitly needs Markdown, interactive tables, charts, diagrams, code editing,
a terminal, collaborative state, or PDF viewing:

- Follow [stack/advanced-capabilities.md](../stack/advanced-capabilities.md)
- Install only the package set for the required capability
- Define its security, accessibility, performance, lifecycle, and test boundary
- For terminals or native modules, verify the exact desktop/server runtime and
  release matrix before installation

## Optional: Deployment Target

Only if needed:

- Web frontend hosting (mandatory #1 default, Cloudflare-First Deployment Policy) → see [Workers Static Assets](../targets/cloudflare-workers-static-assets.md), [Cloudflare Platform Capabilities](../targets/cloudflare-platform-capabilities.md), [templates/wrangler.jsonc.md](../templates/wrangler.jsonc.md), and [`profiles/cloudflare-worker-app.json`](../profiles/cloudflare-worker-app.json) (add `@cloudflare/vite-plugin@^1.72.0` when combining Vite 8 with a Worker entry point)
- Rust API → see [Cloudflare Containers](../targets/cloudflare-containers.md), which also has two free hosts
- Existing Pages project only → see [Cloudflare Pages](../targets/cloudflare-pages.md)
- Vercel (explicit request or recorded Cloudflare non-fit only) → see [targets/vercel.md](../targets/vercel.md)
- Neither Cloudflare target implies D1, KV, R2, Hyperdrive, or Workers runtime bindings unless product capabilities require them
- Desktop → see [targets/electron.md](../targets/electron.md) or [targets/tauri.md](../targets/tauri.md)
- PWA → see [targets/pwa.md](../targets/pwa.md)
