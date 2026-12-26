---
title: "Template: cn() Utility"
version: "4.4.1"
updated: "2026-12-26"
tier: 2
---

# cn() Utility — clsx + tailwind-merge

## With shadcn/ui

Since September 2026, the components of shadcn/ui import `cn` from the npm package
[`cn`](https://ui.shadcn.com/docs/changelog/2026-09-cn), which the CLI installs. Do not add clsx and
tailwind-merge as well. Create `src/shared/utils/cn.ts` with one line, so that the whole project uses the same
function:

```typescript
export { cn } from "cn";
```

The package is still below 1.0, so keep its exact version in the lockfile and read its changelog before an update.

## Without shadcn/ui

### Install

```bash
pnpm add clsx@^2.1.1 tailwind-merge@^3.7.3
```

### Implementation

Create `src/shared/utils/cn.ts`:

```typescript
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
```

## Why This Pattern

1. **clsx** — Handles conditional class concatenation cleanly
2. **tailwind-merge** — Resolves Tailwind class conflicts intelligently
3. **Combined** — The standard pattern of the Tailwind ecosystem

## Usage Examples

```typescript
import { cn } from "@/shared/utils/cn";

// Conditional classes
<div
  className={cn(
    "rounded-lg border p-4",
    isActive && "border-blue-500 bg-blue-50",
    isDisabled && "cursor-not-allowed opacity-50",
  )}
/>;

// Component with className prop (conflict resolution)
interface ButtonProps {
  className?: string;
  variant?: "primary" | "secondary";
}

export function Button({
  className,
  variant = "primary",
}: ButtonProps): React.JSX.Element {
  return (
    <button
      className={cn(
        "rounded-md px-4 py-2 font-medium",
        variant === "primary" && "bg-blue-600 text-white",
        variant === "secondary" && "bg-gray-200 text-gray-800",
        className, // Consumer overrides win
      )}
    />
  );
}

// Conflict resolution in action:
<Button className="px-8" />;
// Result: "rounded-md py-2 font-medium bg-blue-600 text-white px-8"
// Note: px-4 was replaced by px-8 automatically
```

## Rules

- ALWAYS use `cn()` for conditional Tailwind classes
- NEVER use template literals for class concatenation
- NEVER use manual string concatenation
- The `cn()` file is **required** in every project that uses Tailwind CSS
