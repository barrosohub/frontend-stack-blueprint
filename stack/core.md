---
title: "Frontend Core: TypeScript, React, Routing"
version: "4.4.1"
updated: "2026-12-26"
tier: 1
---

# Frontend Core: TypeScript, React, Routing

> A new backend, worker, command-line tool, or MCP server uses [Rust](rust.md) first.

## TypeScript ≥7

| Attribute   | Value                                                                |
| ----------- | -------------------------------------------------------------------- |
| Role        | Language of the web interface, and of servers already in TypeScript  |
| Min Version | ≥7.0                                                                 |
| Status      | ✅ Core                                                              |
| Install     | See [the TypeScript template](../templates/tsconfig.json.md#install) |

### Rules

- `strict: true` in tsconfig — non-negotiable
- Type-check with `tsc -b`; `tsc --noEmit` checks nothing when the root config only
  holds project references
- A tool that still needs the TypeScript 6 API, such as `typescript-eslint`, uses
  [two aliases](../templates/tsconfig.json.md#typescript-6-api); `tsc` stays on 7
- `any` is **PROHIBITED** — use `unknown` + type guards
- Exported/public boundaries and complex functions require explicit types;
  allow clear local inference
- Use `interface` for object shapes, `type` for unions/intersections
- Use `as const` for literal values
- Use discriminated unions for complex state

### tsconfig Essentials

```jsonc
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "target": "ES2025",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "types": ["vite/client", "vitest/globals"],
    "paths": { "@/*": ["./src/*"] },
  },
}
```

See [templates/tsconfig.json.md](../templates/tsconfig.json.md) for full config.

---

## React ≥19.2.9

| Attribute   | Value                                       |
| ----------- | ------------------------------------------- |
| Role        | UI rendering framework                      |
| Min Version | ≥19.2.9                                     |
| Current     | `19.3.1`                                    |
| Status      | ✅ Core                                     |
| Install     | `pnpm add react react-dom`                  |
| Types       | `pnpm add -D @types/react @types/react-dom` |

> **⚠️ Security note (React Server Components):** RSC Flight transport had
> critical CVEs in December 2025 and October 2026 (`CVE-2026-126187` /
> `GHSA-xqc2-xf4c-x3h3` RCE and `GHSA-h3gv-c5rc-p453` DoS in
> `react-server-dom-*`, affecting releases through `19.2.8` and `19.3.0`).
> Client-only SPAs without a server or RSC bundler plugin are unaffected,
> while RSC applications MUST use at least `19.2.9` on the 19.2 branch or
> `19.3.1` (pinned in `stack.yaml`). New advisories appear in the
> [React repository](https://github.com/facebook/react/security/advisories).

### Rules

- Product UI uses function components and Hooks
- A class component is permitted only where React still requires it, notably an
  Error Boundary using `getDerivedStateFromError` or `componentDidCatch`
- Hooks for ALL logic reuse
- Props with explicit interfaces
- Error Boundaries for fault tolerance
- React Compiler 1.x is stable and MAY be enabled incrementally after compatibility
  checks; do not remove measured memoization blindly
- React 19.3 stabilizes `<ViewTransition>`, Fragment Refs, and Trusted Types
  support when compatible with the declared browser matrix

### Patterns

```typescript
// ✅ CORRECT — functional component with typed props
interface DashboardProps {
  userId: string;
  variant: "compact" | "full";
}

export function Dashboard({
  userId,
  variant,
}: DashboardProps): React.JSX.Element {
  const { data } = useUserData(userId);
  return <DashboardView data={data} variant={variant} />;
}

// ❌ WRONG for product UI — class component
class Dashboard extends React.Component { ... }
```

---

## Routing

### TanStack Router ≥1 (Default)

| Attribute | Value                                                             |
| --------- | ----------------------------------------------------------------- |
| Role      | Type-safe client-side routing                                     |
| Status    | ✅ Core (default)                                                 |
| Install   | `pnpm add @tanstack/react-router @tanstack/react-router-devtools` |

**Why default:** Superior type-safety, native integration with TanStack
Query/Store, file-based route generation, built-in search params validation.

### React Router ≥8 (Alternative)

| Attribute | Value                                 |
| --------- | ------------------------------------- |
| Role      | Client-side routing with data loaders |
| Status    | ✅ Core (alternative)                 |
| Install   | `pnpm add react-router`               |

React Router 8 is ESM-only and requires Node.js ≥22.22.0 and React ≥19.2.7. Use 8.5.1 or later: earlier
releases have high-severity flaws, such as
[GHSA-2rq8-3rm6-2w8f](https://github.com/advisories/GHSA-2rq8-3rm6-2w8f).

**When to use:** Teams already experienced with React Router, or projects
requiring SSR via React Router framework mode. Remix 3 is a separate framework.

### Agent Behavior

- If developer doesn't specify → use **TanStack Router**
- If developer specifies React Router → use React Router
- If context is ambiguous → **ASK the developer**
- Never mix both routers in the same project

See [rationale/why-tanstack-router.md](../rationale/why-tanstack-router.md) for detailed comparison.
