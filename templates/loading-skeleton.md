---
title: "Template: Loading Skeleton"
version: "4.2.0"
updated: "2026-12-25"
tier: 2
---

# Loading Skeleton Template

Show a skeleton whenever the UI waits for data that it does not have yet: a list, a record,
or any API response. The rules are in [Loading States](../stack/ui.md#loading-states).

```bash
pnpm add @tanstack/react-query@^5.108.7
```

## The placeholder

With shadcn/ui, `pnpm dlx shadcn@4.24.1 add skeleton` creates this component. Without it,
copy the block.

```tsx
// src/shared/components/ui/skeleton.tsx
import type { ComponentProps } from "react";

import { cn } from "@/shared/utils/cn";

export function Skeleton({
  className,
  ...props
}: ComponentProps<"div">): React.JSX.Element {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "rounded-md bg-gray-200 motion-safe:animate-pulse",
        className,
      )}
      {...props}
    />
  );
}
```

## A list with every state

The skeleton repeats the layout of a real row, so nothing moves when the data arrives.

```tsx
// src/features/users/components/UserList.tsx
import { useQuery } from "@tanstack/react-query";

import { Skeleton } from "@/shared/components/ui/skeleton";

export interface User {
  id: string;
  name: string;
}

interface UserListProps {
  loadUsers: (signal: AbortSignal) => Promise<User[]>;
}

const PLACEHOLDER_ROWS = ["a", "b", "c", "d", "e"];

function UserListSkeleton(): React.JSX.Element {
  return (
    <div role="status" aria-label="Loading users" className="divide-y">
      {PLACEHOLDER_ROWS.map((row) => (
        <div key={row} className="flex h-14 items-center gap-3">
          <Skeleton className="size-8 rounded-full" />
          <Skeleton className="h-4 w-40" />
        </div>
      ))}
    </div>
  );
}

export function UserList({ loadUsers }: UserListProps): React.JSX.Element {
  const { data, isError, isPending, refetch } = useQuery({
    queryKey: ["users"],
    queryFn: ({ signal }) => loadUsers(signal),
  });

  // True only without data, so a background refresh keeps the list on screen.
  if (isPending) return <UserListSkeleton />;

  // A failed refresh also keeps the list that is already there.
  if (isError && !data) {
    return (
      <div role="alert">
        <p>Could not load the users.</p>
        <button type="button" onClick={() => void refetch()}>
          Try again
        </button>
      </div>
    );
  }

  if (data.length === 0) return <p>No users yet.</p>;

  return (
    <ul className="divide-y">
      {data.map((user) => (
        <li key={user.id} className="flex h-14 items-center gap-3">
          <span
            aria-hidden="true"
            className="size-8 rounded-full bg-gray-300"
          />
          {user.name}
        </li>
      ))}
    </ul>
  );
}
```

## Its test

```tsx
// src/features/users/components/UserList.test.tsx
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";

import { type User, UserList } from "@/features/users/components/UserList";

function renderList(loadUsers: () => Promise<User[]>): QueryClient {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <UserList loadUsers={loadUsers} />
    </QueryClientProvider>,
  );
  return client;
}

const ada: User = { id: "1", name: "Ada" };

describe("UserList", () => {
  it("shows the skeleton only until the first data arrives", async () => {
    const loadUsers = vi
      .fn<() => Promise<User[]>>()
      .mockResolvedValueOnce([ada])
      .mockReturnValue(new Promise<User[]>(() => undefined));
    const client = renderList(loadUsers);
    expect(screen.getByRole("status", { name: "Loading users" })).toBeVisible();
    expect(await screen.findByText("Ada")).toBeVisible();

    void client.invalidateQueries();
    await vi.waitFor(() => {
      expect(loadUsers).toHaveBeenCalledTimes(2);
    });
    expect(screen.getByText("Ada")).toBeVisible();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("replaces the skeleton with an empty state", async () => {
    renderList(() => Promise.resolve([]));
    expect(await screen.findByText("No users yet.")).toBeVisible();
  });

  it("replaces the skeleton with an error that can be retried", async () => {
    const loadUsers = vi
      .fn<() => Promise<User[]>>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue([ada]);
    renderList(loadUsers);
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Ada")).toBeVisible();
  });
});
```
