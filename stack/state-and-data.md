---
title: "State & Data"
version: "4.4.1"
updated: "2026-12-26"
tier: 1
---

# State & Data

## Zustand (Client State)

| Attribute   | Value                   |
| ----------- | ----------------------- |
| Role        | Client state management |
| Min Version | ≥5.0 (`5.1.0`)          |
| Status      | ✅ Core                 |
| Install     | `pnpm add zustand`      |

### Why Zustand

- Minimal API — no boilerplate (no reducers, no actions, no dispatchers)
- Tiny bundle (~1KB)
- Type-safe with TypeScript out of the box
- No providers needed — stores work outside React tree
- Middleware ecosystem (persist, devtools, immer)
- Battle-tested in production (used by thousands of apps)
- Excellent LLM/AI agent training data

### Rules

- Use for UI state, user preferences, local app state
- NO Redux, NO MobX — Zustand is the standard
- Keep stores small and focused — one per feature/domain
- Stores live in `src/features/<feature>/store.ts`

### Pattern

```typescript
import { create } from "zustand";

interface ThemeState {
  mode: "light" | "dark";
  accentColor: string;
  toggleMode: () => void;
}

export const useThemeStore = create<ThemeState>((set) => ({
  mode: "light",
  accentColor: "#3b82f6",
  toggleMode: () =>
    set((s) => ({
      mode: s.mode === "light" ? "dark" : "light",
    })),
}));

// In component:
function ThemeToggle(): React.JSX.Element {
  const { mode, toggleMode } = useThemeStore();
  return <button onClick={toggleMode}>{mode}</button>;
}
```

> TanStack Store remains under evaluation while it is pre-1.0 (`0.11.3`). Reaching v1 is a
> review trigger, not an automatic replacement decision. Zustand remains the
> approved default until evidence, migration cost, and ecosystem fit are assessed.

---

## TanStack Query ≥5.60 (Server State)

| Attribute   | Value                                                           |
| ----------- | --------------------------------------------------------------- |
| Role        | Server state, cache, data fetching                              |
| Min Version | ≥5.60 (`5.108.7`)                                               |
| Status      | ✅ Core                                                         |
| Install     | `pnpm add @tanstack/react-query @tanstack/react-query-devtools` |

### Why TanStack Query

- Automatic caching and deduplication
- Background refetching
- Optimistic updates
- Infinite queries and pagination
- Devtools for debugging
- Type-safe with TypeScript

### Rules

- Use for ALL async/server state — API calls, data fetching
- NEVER store server data in client state (Zustand)
- Query keys must be consistent and descriptive; keep reusable keys alongside
  the feature's hooks (see [Project Structure](../guides/project-structure.md#co-location-for-changes-and-review))
- Custom hooks wrap queries: `useUsers()`, not inline `useQuery()`
- Always handle loading, empty, error, and success states; loading without data shows a [skeleton](ui.md#loading-states)

### Pattern

```typescript
import {
  useMutation,
  type UseMutationResult,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";

// Custom hook wrapping a query
export function useUsers(): UseQueryResult<User[]> {
  return useQuery({
    queryKey: ["users"],
    queryFn: () => api.getUsers(),
  });
}

// Mutation with cache invalidation
export function useCreateUser(): UseMutationResult<
  User,
  Error,
  CreateUserInput
> {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateUserInput) => api.createUser(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
  });
}
```

### State Boundary

| Data Source                        | Solution                                |
| ---------------------------------- | --------------------------------------- |
| API responses, remote data         | TanStack Query                          |
| UI state, preferences, local flags | Zustand                                 |
| Form state                         | React Hook Form                         |
| URL state                          | Router (TanStack Router / React Router) |
