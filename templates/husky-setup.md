---
title: "Template: Husky + lint-staged Setup"
version: "4.4.1"
updated: "2026-12-26"
tier: 2
---

# Husky + lint-staged Setup

## Install

```bash
pnpm add -D husky@^9.1.7 lint-staged@^17.7.0 prettier@^3.10.2
```

The hook also needs Oxlint: see [its template](oxlint.config.md).

## Initialize Husky

Husky needs a Git repository, so run `git init` first in a new project. In a monorepo, install Husky in the
root, next to `.git`.

```bash
pnpm exec husky init
```

This creates `.husky/` directory and a sample pre-commit hook.

## Configure Pre-Commit Hook

```bash
# .husky/pre-commit
pnpm exec lint-staged
```

## Configure lint-staged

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

Without `--no-error-on-unmatched-pattern`, Oxlint fails when every staged file is in its ignore list, such as
generated code.

## Prettier Config

Create `.prettierrc`:

```json
{
  "semi": true,
  "singleQuote": true,
  "trailingComma": "all",
  "printWidth": 80,
  "tabWidth": 2,
  "arrowParens": "always"
}
```

## Verification

```bash
# Stage a file and commit to test the hook
git add .
git commit -m "test: verify husky pre-commit"
# If lint errors exist → commit is blocked ✅
```

## Rules

- Setup is optional local feedback; protected CI remains mandatory
- Code with lint errors NEVER enters the repository
- Pre-commit runs on staged files only (fast)
- Do NOT skip hooks with `--no-verify` in regular workflow
