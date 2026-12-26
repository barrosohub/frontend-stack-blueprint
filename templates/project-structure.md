---
title: "Template: Frontend Project Structure"
version: "4.4.1"
updated: "2026-12-26"
tier: 2
---

# Frontend Project Structure Template

For a Rust project, see [its layout](../stack/rust.md#structure). For both, see [React and Rust](react-rust.md).

## Scaffold

```
my-project/
│
├── public/
│   ├── favicon.ico
│   └── robots.txt
│
├── src/
│   ├── app/
│   │   ├── App.tsx              # Root component
│   │   ├── providers.tsx        # QueryClient, IntlProvider, etc.
│   │   ├── router.tsx           # Route tree
│   │   ├── design-tokens.css    # Generated from DESIGN.md (optional)
│   │   └── app.css              # Tailwind + generated token imports
│   │
│   ├── config/
│   │   └── env.ts               # Validated public configuration
│   │
│   ├── features/                # One folder per domain
│   │   └── <feature>/
│   │       ├── components/      # UI for this feature
│   │       ├── hooks/           # Logic for this feature
│   │       ├── utils/           # Helpers for this feature
│   │       ├── types.ts         # Types for this feature
│   │       ├── <feature>.test.ts
│   │       └── index.ts         # Barrel exports
│   │
│   ├── shared/
│   │   ├── api/                 # Typed network boundary (when applicable)
│   │   │   ├── request.ts
│   │   │   └── request.test.ts
│   │   ├── components/
│   │   │   └── ui/              # shadcn/ui components
│   │   ├── hooks/               # Cross-feature hooks
│   │   ├── utils/
│   │   │   └── cn.ts            # cn() utility, with Tailwind
│   │   └── types/               # Global types
│   │
│   ├── i18n/                    # Translation files
│   │   ├── en.json
│   │   └── pt.json
│   │
│   ├── test/
│   │   └── setup.ts             # Test setup
│   │
│   └── main.tsx                 # Entry point
│
├── e2e/
│   ├── primary-journey.spec.ts
│   └── accessibility.spec.ts
│
├── .github/
│   ├── dependabot.yml
│   └── workflows/
│       └── ci.yml
│
├── .husky/
│   └── pre-commit               # pnpm exec lint-staged
│
├── DESIGN.md                     # Optional product design contract
├── .env.example                  # Safe public names/examples only
├── .nvmrc                        # Maintained Node release used by CI
├── index.html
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

- Feature modules are **self-contained** — tests, types, hooks co-located
- `shared/` only contains code used by **2+ features** with a stable responsibility
- Reusable query keys live alongside the feature's hooks
- Every feature has an `index.ts` barrel file
- All imports use `@/` path aliases
- `cn.ts`, when the project uses Tailwind, is always at `src/shared/utils/cn.ts`
- Root `DESIGN.md` is opt-in and must be customized before use
- `src/app/design-tokens.css` is generated and must not be hand-edited
- Features import typed `env`; they never read raw `import.meta.env`
- Network transport stays in `shared/api`; domain usage stays in features
- Feature query hooks never hand-roll retry or caching; TanStack Query owns both
- Critical E2E and accessibility journeys stay in top-level `e2e/`
- Protected CI, not Husky, is the authoritative merge gate
