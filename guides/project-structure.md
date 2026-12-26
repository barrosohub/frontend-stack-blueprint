---
title: "Frontend Project Structure"
version: "4.4.1"
updated: "2026-12-26"
tier: 2
---

# Frontend Project Structure

> Feature-based structure reference. This is the ONLY accepted pattern for a React app. A Rust project follows
> [its own layout](../stack/rust.md#structure), and both together follow the
> [combined template](../templates/react-rust.md).

## Full Structure

```
my-project/
├── public/
│   ├── favicon.ico
│   └── robots.txt
├── src/
│   ├── app/                        # App-level setup
│   │   ├── App.tsx                 # Root component
│   │   ├── providers.tsx           # Provider composition
│   │   ├── router.tsx              # Route definitions
│   │   ├── design-tokens.css       # Generated from DESIGN.md (when activated)
│   │   └── app.css                 # Global styles (Tailwind imports)
│   │
│   ├── config/
│   │   └── env.ts                  # Validated public environment contract
│   │
│   ├── features/                   # ⭐ Feature modules (core pattern)
│   │   ├── auth/
│   │   │   ├── components/
│   │   │   │   ├── LoginForm.tsx
│   │   │   │   ├── SignupForm.tsx
│   │   │   │   └── AuthGuard.tsx
│   │   │   ├── hooks/
│   │   │   │   ├── useAuth.ts
│   │   │   │   └── useSession.ts
│   │   │   ├── utils/
│   │   │   │   └── token.ts
│   │   │   ├── types.ts
│   │   │   ├── auth.test.ts
│   │   │   └── index.ts            # Barrel file
│   │   │
│   │   ├── dashboard/
│   │   │   ├── components/
│   │   │   ├── hooks/
│   │   │   ├── types.ts
│   │   │   └── index.ts
│   │   │
│   │   └── settings/
│   │       ├── components/
│   │       ├── hooks/
│   │       └── index.ts
│   │
│   ├── shared/                     # Shared across features
│   │   ├── api/                    # Network boundary (when applicable)
│   │   │   ├── request.ts
│   │   │   └── request.test.ts
│   │   ├── components/
│   │   │   ├── ui/                 # shadcn/ui components
│   │   │   │   ├── button.tsx
│   │   │   │   ├── dialog.tsx
│   │   │   │   └── input.tsx
│   │   │   ├── Layout.tsx
│   │   │   └── ErrorBoundary.tsx
│   │   ├── hooks/
│   │   │   ├── useMediaQuery.ts
│   │   │   └── useDebounce.ts
│   │   ├── utils/
│   │   │   └── cn.ts               # ⭐ cn() utility (with Tailwind)
│   │   └── types/
│   │       └── common.ts
│   │
│   ├── i18n/                       # Translations
│   │   ├── en.json
│   │   └── pt.json
│   │
│   ├── test/                       # Test setup
│   │   └── setup.ts
│   │
│   └── main.tsx                    # Entry point
│
├── e2e/                            # Critical Playwright journeys
│   ├── primary-journey.spec.ts
│   └── accessibility.spec.ts
├── .github/
│   ├── dependabot.yml
│   └── workflows/
│       └── ci.yml
├── .husky/
│   └── pre-commit
├── DESIGN.md                        # Optional product design contract
├── .env.example                     # Safe names/examples, never secrets
├── .nvmrc                           # Maintained Node release used by CI
├── playwright.config.ts
├── tsconfig.json              # Only references to the next two
├── tsconfig.app.json
├── tsconfig.node.json
├── vite.config.ts
├── vitest.config.ts
├── oxlint.config.ts
├── .prettierrc
├── package.json
├── pnpm-lock.yaml
├── blueprint.config.json      # Profiles that this project follows
├── wrangler.jsonc             # Only on Cloudflare Workers
└── README.md
```

## Rules

1. **`features/`** — Each feature is a self-contained module
2. **`shared/`** — Only code used by 2+ features with a stable responsibility
3. **Co-location** — Tests, types, hooks live next to their feature
4. **Barrel files** — Every feature has `index.ts` with named exports
5. **Path aliases** — `@/features/auth`, `@/shared/utils/cn`
6. **No orphans** — Every file belongs to a feature or shared
7. **Design contract** — When root `DESIGN.md` exists, read it before UI work
8. **Generated tokens** — Never hand-edit `src/app/design-tokens.css`
9. **Environment boundary** — Features import typed `env`, never raw `import.meta.env`
10. **API boundary** — Transport code lives in `shared/api`; domain usage stays in features
11. **E2E boundary** — Critical journeys and accessibility live in top-level `e2e/`
12. **CI authority** — The protected-branch workflow verifies the production artifact

## Co-location for changes and review

Keep the UI, feature-specific query hook, domain types, and behavior tests in the
same feature. A feature-owned hook uses the shared API boundary; it must not
reimplement transport or runtime response validation (owned by `shared/api/`),
nor hand-roll retry or caching logic (owned by TanStack Query configuration).
Setting query options such as `retry` or `staleTime` on the feature's
`useQuery` call is configuration, not reimplementation. Place reusable query
keys alongside the feature's hooks. Move code to `shared/` only when it is used
by at least two features and has a stable responsibility.

For example, a `users/` feature can group `components/UserList.tsx`,
`hooks/useUsers.ts`, `types.ts`, and `users.test.ts`; its hook calls the
project-owned `shared/api/` boundary and uses TanStack Query. Cover loading,
error, empty, and success states where applicable. See
[API boundaries](../stack/api-boundaries.md) for cancellation, validation, and
retry ownership, and [State & Data](../stack/state-and-data.md) for query rules.
This is an organizational example, not a mandate to install additional libraries.

## Import Examples

```typescript
// ✅ CORRECT
import { useAuth } from "@/features/auth";
import { cn } from "@/shared/utils/cn";
import { Button } from "@/shared/components/ui/button";

// ❌ WRONG
import { useAuth } from "../../../features/auth/hooks/useAuth";
import { cn } from "../../shared/utils/cn";
```
