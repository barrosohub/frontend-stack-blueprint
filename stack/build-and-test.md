---
title: "Frontend Build & Test"
version: "4.4.1"
updated: "2026-12-26"
tier: 1
---

# Frontend Build & Test

> For the checks and tests of a Rust project, see [Rust](rust.md) and the CI in the
> [API template](../templates/rust-api.md#ci).

## Vite-First Build Policy (MANDATORY, top priority)

Vite is the **mandatory, top-priority build foundation** of this blueprint. It
is the dev server, production build tool, and plugin host for every web UI,
desktop renderer (Electron and Tauri), PWA, and Cloudflare frontend. Vitest is
the mandatory unit and integration runner on the same Vite pipeline.

- Scaffold new projects with the official CLI:
  `pnpm create vite@9.4.0 <project> --template react-ts`.
- Integrate frameworks and services through Vite plugins: `@vitejs/plugin-react`
  (Oxc Fast Refresh), `@tailwindcss/vite`, `@cloudflare/vite-plugin`,
  `vite-plugin-pwa`, and `@storybook/react-vite`.
- SSR/SSG is optional and must stay Vite-based. React Router 8 framework mode is
  the supported path today; TanStack Start and Void remain under evaluation.
- webpack, Rspack/Rsbuild, Parcel, Create React App (`react-scripts`), and
  Next.js are banned in `stack.yaml` and fail conformance. An exception requires
  explicit developer approval recorded as a time-boxed `core.no-banned-packages`
  waiver with an owner and expiry date.

### Native-Speed Tooling Policy

Build and test speed is a product requirement. Prefer GA tooling compiled to
native code, mostly Rust, on the critical path:

| Stage              | Native-speed default           | Status        |
| ------------------ | ------------------------------ | ------------- |
| Bundling           | Rolldown (bundled with Vite 8) | ✅ GA         |
| Transform/minify   | Oxc (bundled with Vite 8)      | ✅ GA         |
| CSS minify         | Lightning CSS                  | ✅ GA         |
| Tailwind engine    | Tailwind CSS 4 Oxide           | ✅ GA         |
| Package management | pnpm 12 (Rust CLI)             | ✅ GA         |
| Lint               | Oxlint                         | ✅ GA         |
| Format             | Oxfmt (pre-1.0)                | 🔬 Evaluating |
| Type checking      | tsrs (GA since `2026-12-18`)   | 🔬 Evaluating |
| Unified toolchain  | Vite+ (`vp`)                   | 🔬 Evaluating |

Speed never overrides the evidence bar: a native tool replaces an approved tool
only after it is GA and passes the parity gates in
[backlog/under-evaluation.md](../backlog/under-evaluation.md). Do not install
`@vitejs/plugin-react-oxc` (deprecated; `@vitejs/plugin-react` 6 already uses
Oxc) and do not reintroduce esbuild as the Vite 8 minifier.

## Vite ≥8

| Attribute   | Value                                   |
| ----------- | --------------------------------------- |
| Role        | Dev server + production build           |
| Min Version | ≥8.3.7                                  |
| Requires    | Node.js >=22.22                         |
| Status      | ⭐ Mandatory (top priority)             |
| Install     | `pnpm add -D vite @vitejs/plugin-react` |

### Why Vite

- Native ESM dev server — instant hot reload
- Rolldown production builds and Oxc transforms
- First-class TypeScript support
- Official React plugin
- Rich plugin ecosystem

### Config Essentials

```typescript
// vite.config.ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  resolve: {
    tsconfigPaths: true,
  },
  build: { sourcemap: false },
});
```

See [templates/vite.config.md](../templates/vite.config.md) for full config.

---

## Vitest ≥5

| Attribute   | Value                                                                                      |
| ----------- | ------------------------------------------------------------------------------------------ |
| Role        | Unit + integration testing                                                                 |
| Min Version | ≥5.0.5 (`5.1.2`)                                                                           |
| Status      | ✅ Core                                                                                    |
| Install     | `pnpm add -D vitest @testing-library/react @testing-library/dom @testing-library/jest-dom` |

### Why Vitest

- Native Vite integration — shared config, shared Vite server, same transforms
- Jest-compatible API — minimal learning curve
- Lightning fast — parallel execution, native ESM, static test collection
- Built-in code coverage and trace view
- Stricter test hygiene defaults (`clearMocks` enabled, unawaited async assertions caught)

### Rules

- Every module MUST have tests (hooks and utils at minimum)
- Use `describe` / `it` / `expect` pattern
- Use React Testing Library for component tests
- Test behavior, not implementation details
- Always `await` async assertions (`expect.element`, `waitFor`, `findBy*`)
- Descriptive test names: `it('should redirect unauthenticated users')`

### Config Essentials

```typescript
// vitest.config.ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
  },
});
```

See [templates/vitest.config.md](../templates/vitest.config.md) for full config.

---

## Playwright

| Attribute   | Value                                                              |
| ----------- | ------------------------------------------------------------------ |
| Role        | Production E2E, browser compatibility, accessibility, visual smoke |
| Min Version | ≥1.61                                                              |
| Status      | ✅ Required for user-facing deployed applications                  |
| Install     | `pnpm add -D @playwright/test @axe-core/playwright`                |

### Why Playwright

- Exercises Chromium, Firefox, and WebKit through one runner
- Auto-waits for actionable elements and provides web-first assertions
- Captures traces, screenshots, video, and HTML reports for CI diagnosis
- Tests the production build and critical browser behavior
- Integrates automated axe accessibility scans without inventing a second E2E stack

### Rules

- Cover critical journeys, not every implementation branch
- Test the built artifact through `vite preview`
- Use role, label, and visible-name locators instead of CSS structure
- Retry only in CI; preserve the trace on first retry
- Treat repeated flakiness as a defect
- Match Playwright projects to the declared target/browser matrix

See [templates/playwright.config.md](../templates/playwright.config.md).

## Production Source Maps

Keep public production source maps disabled by default. If an error-monitoring
service needs them, generate hidden maps, upload them privately during CI, and
remove them from the published artifact. Never expose maps containing proprietary
source or secrets through a public asset path.

---

## Network Contract Testing

Use MSW ≥3 when a project consumes network APIs.

| Attribute   | Value                                                    |
| ----------- | -------------------------------------------------------- |
| Role        | Deterministic network mocks in browser and Node.js tests |
| Min Version | ≥3.0 (`3.0.10`)                                          |
| Status      | ⭐ Capability-gated                                      |
| Install     | `pnpm add -D msw@^3.0.10`                                |

Reuse canonical handlers across Vitest integration tests, isolated component
development, and deterministic browser scenarios. Cover success, empty, slow,
cancelled, unauthorized, rate-limited, server-error, and malformed responses.
Mocks do not replace staging smoke tests or provider/consumer contract checks.

See [api-boundaries.md](api-boundaries.md).

---

## Component and Visual Testing

Storybook is optional. Activate it for a shared design system, a reusable
component platform, or a large interactive state matrix.

- Run interaction and accessibility checks in CI when activated.
- Use Playwright screenshots for a small set of stable critical views.
- Chromatic is an optional managed-service decision, never a base requirement.
- Review visual baseline updates explicitly; do not auto-accept them.

---

## Quality Gate

### Husky (Git Hooks)

| Attribute | Value                  |
| --------- | ---------------------- |
| Role      | Pre-commit gate        |
| Install   | `pnpm add -D husky`    |
| Init      | `pnpm exec husky init` |

Husky is optional local feedback. The protected CI gate is mandatory.

### lint-staged

| Attribute | Value                            |
| --------- | -------------------------------- |
| Role      | Run linters only on staged files |
| Install   | `pnpm add -D lint-staged`        |

### Oxlint

| Attribute | Value                                                             |
| --------- | ----------------------------------------------------------------- |
| Role      | Code linting                                                      |
| Install   | `pnpm add -D oxlint oxlint-tsgolint`                              |
| Status    | ✅ Default ([ADR-042](../docs/adr/0016-oxlint-default-linter.md)) |

Start from the [template](../templates/oxlint.config.md). It uses the shared configuration
`stack-blueprint/oxlint`, which has the type-aware rules and the rules of this blueprint.

### ESLint (Alternative)

| Attribute | Value                                                                                                   |
| --------- | ------------------------------------------------------------------------------------------------------- |
| Role      | Code linting                                                                                            |
| Install   | `pnpm add -D eslint @eslint/js typescript-eslint eslint-plugin-react-hooks eslint-plugin-react-refresh` |

Use flat config format (`eslint.config.js`). No legacy `.eslintrc`.
`typescript-eslint` needs the TypeScript 6 alias described in
[templates/tsconfig.json.md](../templates/tsconfig.json.md#typescript-6-api). Use it in a project that
already has it, or that needs a plugin that Oxlint cannot run.

### Prettier

| Attribute | Value                  |
| --------- | ---------------------- |
| Role      | Code formatting        |
| Install   | `pnpm add -D prettier` |

### Pre-Commit Pipeline

```bash
# .husky/pre-commit
pnpm exec lint-staged
```

```jsonc
// package.json or .lintstagedrc
{
  "lint-staged": {
    "*.{ts,tsx}": [
      "oxlint --fix --no-error-on-unmatched-pattern",
      "prettier --write",
    ],
    "*.{json,md,css}": ["prettier --write"],
  },
}
```

**Code with lint errors NEVER enters the repository.**

### Production CI Pipeline

Husky provides fast local feedback. The authoritative merge gate runs in a clean
CI environment and MUST include every applicable command:

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test:unit
pnpm build
pnpm test:e2e
```

Protect the default branch with required checks. Upload diagnostic artifacts on
failure without leaking secrets. The reference workflow is
[templates/github-actions-ci.md](../templates/github-actions-ci.md).

### Accessibility Gate

- Default conformance target: WCAG 2.2 Level AA
- Block new automated axe violations on representative routes and states
- Manually verify keyboard, focus, zoom/reflow, reduced motion, and a screen-reader
  primary journey before major release
- Never claim WCAG conformance from automated tests alone

### Performance Gate

- Enforce route-aware transfer budgets on the production artifact
- Track field LCP ≤2.5 s, INP ≤200 ms, and CLS ≤0.1 at the 75th percentile
- Use lab measurements as regression signals and RUM/CrUX as field truth
- Require rationale and owner for any intentional budget increase

See [Production Reliability](reliability.md) and
[templates/performance-budgets.md](../templates/performance-budgets.md).

## Compatibility Note

The blueprint is `pnpm`-first. `npm` remains compatible, but `pnpm`
commands are the primary instructions across all setup and maintenance
docs.
