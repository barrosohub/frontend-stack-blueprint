---
title: "Template: TypeScript 7 project references"
version: "3.0.0"
updated: "2026-12-24"
tier: 2
---

# TypeScript 7 configuration templates

Use separate browser and tooling configurations so Node.js globals do not leak
into application code.

## `tsconfig.json`

```jsonc
{
  "files": [],
  "references": [
    { "path": "./tsconfig.app.json" },
    { "path": "./tsconfig.node.json" },
  ],
}
```

## `tsconfig.app.json`

```jsonc
{
  "compilerOptions": {
    "target": "ES2025",
    "lib": ["ES2025", "DOM"],
    "types": ["vite/client", "vitest/globals"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "moduleDetection": "force",
    "noEmit": true,
    "tsBuildInfoFile": "./node_modules/.tmp/tsconfig.app.tsbuildinfo",
    "jsx": "react-jsx",

    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "noUncheckedSideEffectImports": true,

    "paths": {
      "@/*": ["./src/*"],
    },

    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
  },
  "include": ["src"],
}
```

## `tsconfig.node.json`

```jsonc
{
  "compilerOptions": {
    "target": "ES2025",
    "lib": ["ES2025", "DOM"],
    "types": ["node"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true,
    "moduleDetection": "force",
    "noEmit": true,
    "tsBuildInfoFile": "./node_modules/.tmp/tsconfig.node.tsbuildinfo",
    "strict": true,
    "skipLibCheck": true,
  },
  "include": [
    "vite.config.ts",
    "vitest.config.ts",
    "playwright.config.ts",
    "oxlint.config.ts",
    "e2e",
  ],
}
```

## Install

```bash
pnpm add -D typescript@^7.0.2 @types/node@^26.6.12
```

## Type-check command

Use `tsc -b`. The root `tsconfig.json` only holds project references, so
`tsc --noEmit` checks zero files and always succeeds.

## TypeScript 7 notes

- Do not use `baseUrl`; it was deprecated in TypeScript 6 and removed from the
  supported TypeScript 7 configuration path.
- Declare `types` explicitly. TypeScript 7 does not implicitly load every
  package under `@types`.
- `vitest/globals` types the `describe`/`it`/`expect` globals enabled by
  [`vitest.config.ts`](vitest.config.md).
- `DOM` in the tooling config serves Playwright callbacks that run in the page.
- `DOM.Iterable` is no longer needed separately because iterable DOM types are
  included by `DOM`.
- Keep the browser/runtime matrix authoritative. Change `target` and `lib` only
  when the product's compatibility policy requires it.

## TypeScript 6 API

Some tools still import the TypeScript 6 API and fail on TypeScript 7. The one in this blueprint is
`typescript-eslint` ([tracking issue](https://github.com/typescript-eslint/typescript-eslint/issues/13457)),
so a project on [ESLint](eslint.config.md) needs two aliases. `tsc` stays on TypeScript 7, and the
`typescript` name resolves to the official compatibility package:

```bash
pnpm add -D "@typescript/native@npm:typescript@^7.0.2" "typescript@npm:@typescript/typescript6@^6.0.2"
```

A project on [Oxlint](oxlint.config.md) does not need them.
