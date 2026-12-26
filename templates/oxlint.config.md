---
title: "Template: Oxlint Configuration"
version: "4.5.1"
updated: "2026-12-26"
tier: 2
---

# oxlint.config.ts Template

```bash
pnpm add -D oxlint@^1.99.0 oxlint-tsgolint@^7.1.2000 "stack-blueprint@github:barrosohub/stack-blueprint#v4.5.1"
```

```typescript
import { defineConfig } from "oxlint";
import stackBlueprint from "stack-blueprint/oxlint";

export default defineConfig({
  extends: [stackBlueprint],
  ignorePatterns: [
    // Keep this line. Without it, Oxlint type-checks every dependency and can
    // use all the memory of the machine.
    "node_modules/",
    "dist/",
    "*.config.*",
    "src/shared/api/generated/",
  ],
  // Rules of your project go here, and win over the shared ones.
  rules: {},
});
```

Run it with `oxlint --deny-warnings`.

## Key Points

- `oxlint-tsgolint` runs the rules that need types, such as `no-floating-promises`. It has its
  own copy of TypeScript 7, so the project needs no TypeScript 6 alias.
- The shared configuration lists each rule by name. An Oxlint update adds no rule until the
  blueprint lists it.
- `typescript/no-explicit-any` enforces the no-`any` rule, and
  `typescript/explicit-module-boundary-types` asks for types on what a module exports.
- `typescript/no-misused-promises` allows async JSX handlers such as
  `onSubmit={handleSubmit(onSubmit)}`. The handler itself must catch and show its errors.
- React Hooks, React Compiler, and React Refresh rules are included.
- `ignorePatterns` also excludes [generated schemas](react-rust.md).

## Stack Blueprint Rules

The shared configuration turns the frontend rules that a linter can prove into errors:

| Rule                                       | Rejects                                                                 |
| ------------------------------------------ | ----------------------------------------------------------------------- |
| `stack-blueprint/no-deep-relative-imports` | `../../../` or deeper within `src/`; use the `@/*` alias                |
| `stack-blueprint/no-banned-packages`       | Imports of the packages banned in `stack.yaml`, with the replacement    |
| `stack-blueprint/no-class-components`      | React class components, except Error Boundaries                         |
| `stack-blueprint/no-raw-client-env`        | `import.meta.env.VITE_*` outside [the `env.ts` module](env-contract.md) |

- To adopt them in an existing project, set a rule to `"warn"` under `rules`, and remove that line
  when the violations are gone.
- Pin a release tag, so a blueprint update cannot change your lint result without a review.

## What Is Not Stable Yet

Oxlint itself is stable. Two parts that this configuration uses are not:

- **JS plugins are in alpha.** The four rules above run through them.
- **`typescript/no-unnecessary-condition`** is in the `nursery` category of Oxlint.

Pin `oxlint` and `oxlint-tsgolint` in the lockfile, and update them together. If one of these parts
fails in your project, use [ESLint](eslint.config.md), which runs the same rules.

## Move from ESLint

1. Install the packages above, and add `oxlint.config.ts`.
2. Change the `lint` script to `oxlint --deny-warnings`, and `eslint --fix` in lint-staged to
   `oxlint --fix --no-error-on-unmatched-pattern`.
3. Replace `eslint-disable` comments with `oxlint-disable` as you change those files. Oxlint
   accepts both.
4. If the project has ESLint plugins of its own, list them in `jsPlugins`, or stay on ESLint.
5. Remove the ESLint packages. When nothing else imports the TypeScript 6 API, remove
   [the aliases](tsconfig.json.md#typescript-6-api) too.
