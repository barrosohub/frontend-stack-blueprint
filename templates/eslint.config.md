---
title: "Template: ESLint Flat Config"
version: "3.0.0"
updated: "2026-12-24"
tier: 2
---

# eslint.config.js Template

```bash
pnpm add -D "@typescript/native@npm:typescript@^7.0.2" "typescript@npm:@typescript/typescript6@^6.0.2" eslint@^10.17.0 @eslint/js@^10.0.1 typescript-eslint@^8.75.0 eslint-plugin-react-hooks@^7.1.1 eslint-plugin-react-refresh@^0.5.8
```

```javascript
import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default defineConfig(
  {
    ignores: ["dist/", "node_modules/", "*.config.*"],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  reactHooks.configs.flat.recommended,
  reactRefresh.configs.vite,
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

- Needs the TypeScript 6 API under the `typescript` name; see [the TypeScript template](tsconfig.json.md#install). Without the alias, ESLint fails at startup on TypeScript 7
- Uses ESLint 10 flat config (`eslint.config.js`) with `defineConfig` from `"eslint/config"` (replaces deprecated `tseslint.config()`)
- Enables `typescript-eslint` type-aware `strictTypeChecked` and `stylisticTypeChecked`
- React Hooks 7.1 and React Refresh 0.5 recommended Vite rules
- `@typescript-eslint/no-explicit-any: "error"` enforces the no-`any` rule
- `@typescript-eslint/explicit-module-boundary-types` enforces explicit types on exported/public boundaries while allowing clear local inference (aligning with `--max-warnings=0`)
- `no-misused-promises` allows async JSX handlers such as `onSubmit={handleSubmit(onSubmit)}`; the handler itself must catch and surface its errors
- `ignores` excludes build output and root config files
