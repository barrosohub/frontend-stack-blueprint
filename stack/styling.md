---
title: "Styling & Animation"
version: "4.4.1"
updated: "2026-12-26"
tier: 1
---

# Styling & Animation

## Tailwind CSS ≥4

| Attribute   | Value                                       |
| ----------- | ------------------------------------------- |
| Role        | Utility-first CSS framework                 |
| Min Version | ≥4.0                                        |
| Current     | `4.3.5`                                     |
| Status      | ✅ Core                                     |
| Install     | `pnpm add -D tailwindcss @tailwindcss/vite` |
| Engine      | Oxide (Rust) + Lightning CSS                |

### Rules

- Integrate Tailwind only through the first-party `@tailwindcss/vite` plugin; do not add a PostCSS-based Tailwind pipeline to Vite projects

- Tailwind is the ONLY styling solution — no CSS-in-JS, ever
- No styled-components, no Emotion, no CSS modules for components
- Use Tailwind utility classes directly in JSX
- Always combine conditional classes with `cn()` (see below)

## clsx + tailwind-merge (cn() utility)

| Technology         | Role                                     | Install                   |
| ------------------ | ---------------------------------------- | ------------------------- |
| **clsx**           | Conditional class concatenation          | `pnpm add clsx`           |
| **tailwind-merge** | Smart Tailwind class conflict resolution | `pnpm add tailwind-merge` |

### cn() Helper — Required with Tailwind

Every project that uses Tailwind MUST have `src/shared/utils/cn.ts`. With shadcn/ui, it is one line,
`export { cn } from "cn"`, because the components already use
[that package](../templates/cn-utility.md#with-shadcnui). Without shadcn/ui, install the two packages above:

```typescript
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
```

### Usage

```typescript
// ✅ CORRECT — use cn() for conditional classes
<div className={cn(
  "rounded-lg border p-4",
  isActive && "border-blue-500 bg-blue-50",
  isDisabled && "opacity-50 cursor-not-allowed"
)} />

// ✅ CORRECT — cn() resolves conflicts automatically
<div className={cn("px-4 py-2", className)} />
// If className="px-8", result is "py-2 px-8" (px-4 removed)

// ❌ WRONG — template literal concatenation
<div className={`rounded-lg ${isActive ? 'bg-blue-50' : ''}`} />

// ❌ WRONG — string concatenation
<div className={"rounded-lg " + (isActive ? "bg-blue-50" : "")} />
```

Agents MUST use `cn()` whenever combining Tailwind classes conditionally.

---

## DESIGN.md Integration (Optional)

When a project activates the
[DESIGN.md Design Contract](design-system.md), visual tokens originate in the
root `DESIGN.md` and are exported to Tailwind 4 CSS:

```text
DESIGN.md -> src/app/design-tokens.css -> Tailwind utilities -> components
```

- `DESIGN.md` is the source of truth for product design intent and source token values
- `src/app/design-tokens.css` is generated and MUST NOT be hand-edited
- `app.css` imports Tailwind and the generated token file
- shadcn/ui and the declared primitive base (Base UI, Radix UI, or React Aria) remain responsible for component structure and behavior
- Agents MUST read root `DESIGN.md` before creating or restyling UI

```css
@import "tailwindcss";
@import "./design-tokens.css";
```

Do not duplicate the same token in `DESIGN.md`, a handwritten `@theme` block,
and component classes. See [the full contract](design-system.md) for activation,
validation, and stability rules.

---

## Motion (formerly Framer Motion)

| Attribute   | Value                                   |
| ----------- | --------------------------------------- |
| Role        | Declarative animations and gestures     |
| Min Version | ≥15.0 (`15.0.2`)                        |
| Status      | ✅ Core                                 |
| Package     | `motion` (successor to `framer-motion`) |
| Install     | `pnpm add motion@^15.0.2`               |

> **Migration note:** The official package was renamed from `framer-motion`
> to `motion`. New projects should use `motion` with imports from
> `motion/react`. In Motion 15, SVG attributes such as `cx`, `r`, and
> `strokeWidth` are written as CSS styles where supported, and `layout`/`drag`
> features load on demand (`preloadFeatures()` in tests or `motion/react-sync`
> for single-file bundles). See [motion.dev/docs/react-upgrade-guide](https://motion.dev/docs/react-upgrade-guide).

### When to Use

- Page transitions
- Component enter/exit animations
- Gesture-based interactions (drag, swipe)
- Layout animations
- Scroll-linked animations

### Pattern

```typescript
import { motion } from "motion/react";

export function FadeIn({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.3 }}
    >
      {children}
    </motion.div>
  );
}
```

### Rules

- Use Motion for ALL animations — no raw CSS animations for
  complex interactions
- Simple hover/focus states → Tailwind transitions are fine
- Complex enter/exit, layout shifts, gestures → Motion
- Import from `motion/react`, NOT from `framer-motion`
