---
title: "Template: ESLint Flat Config"
version: "4.5.1"
updated: "2026-12-26"
tier: 2
---

# eslint.config.js Template

[Oxlint](oxlint.config.md) is the default linter. ESLint stays approved, without an exception, for a
project that already uses it or needs a plugin that Oxlint cannot run.

```bash
pnpm add -D "@typescript/native@npm:typescript@^7.0.2" "typescript@npm:@typescript/typescript6@^6.0.2" eslint@^10.17.0 @eslint/js@^10.0.1 typescript-eslint@^8.75.0 eslint-plugin-react-hooks@^7.1.1 eslint-plugin-react-refresh@^0.5.8 "stack-blueprint@github:barrosohub/stack-blueprint#v4.5.1"
```

```javascript
import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import stackBlueprint from "stack-blueprint/eslint";
import tseslint from "typescript-eslint";

export default defineConfig(
  {
    ignores: [
      "dist/",
      "node_modules/",
      "*.config.*",
      "src/shared/api/generated/",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  reactHooks.configs.flat.recommended,
  reactRefresh.configs.vite,
  ...stackBlueprint,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/explicit-module-boundary-types": "warn",
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-definitions": ["error", "interface"],
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-misused-promises": [
        "error",
        { checksVoidReturn: { attributes: false } },
      ],
    },
  },
);
```

## Key Points

- Needs the TypeScript 6 API under the `typescript` name; see [the TypeScript template](tsconfig.json.md#typescript-6-api). Without the alias, ESLint fails at startup on TypeScript 7
- Uses ESLint 10 flat config (`eslint.config.js`) with `defineConfig` from `"eslint/config"` (replaces deprecated `tseslint.config()`)
- Enables `typescript-eslint` type-aware `strictTypeChecked` and `stylisticTypeChecked`
- React Hooks 7.1 and React Refresh 0.5 recommended Vite rules
- `@typescript-eslint/no-explicit-any: "error"` enforces the no-`any` rule
- `@typescript-eslint/explicit-module-boundary-types` enforces explicit types on exported/public boundaries while allowing clear local inference (aligning with `--max-warnings=0`)
- `no-misused-promises` allows async JSX handlers such as `onSubmit={handleSubmit(onSubmit)}`; the handler itself must catch and surface its errors
- `ignores` excludes build output, root config files, and [generated schemas](react-rust.md)

## Stack Blueprint Rules

`stack-blueprint/eslint` turns the frontend rules that a linter can prove into errors:

| Rule                                       | Rejects                                                                 |
| ------------------------------------------ | ----------------------------------------------------------------------- |
| `stack-blueprint/no-deep-relative-imports` | `../../../` or deeper within `src/`; use the `@/*` alias                |
| `stack-blueprint/no-banned-packages`       | Imports of the packages banned in `stack.yaml`, with the replacement    |
| `stack-blueprint/no-class-components`      | React class components, except Error Boundaries                         |
| `stack-blueprint/no-raw-client-env`        | `import.meta.env.VITE_*` outside [the `env.ts` module](env-contract.md) |

- The rules have their own names, so they do not replace a `no-restricted-imports` or
  `no-restricted-syntax` that the project already configures.
- The no-`any` rule comes from `typescript-eslint`, not from this preset.
- To adopt it in an existing project, set a rule to `"warn"` after the preset and
  raise it to `"error"` when the violations are gone.
- Pin a release tag, so a blueprint update cannot change your lint result without a
  review.
