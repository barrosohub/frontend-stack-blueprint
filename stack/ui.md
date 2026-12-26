---
title: "UI Components"
version: "4.4.1"
updated: "2026-12-26"
tier: 1
---

# UI Components

## Headless Components

### Base UI (default)

| Attribute | Value                                                |
| --------- | ---------------------------------------------------- |
| Role      | Accessible, unstyled React components                |
| Status    | ⭐ Default primitive base for new shadcn/ui projects |
| Current   | `1.9.0`                                              |
| Install   | Prefer `pnpm dlx shadcn@4.24.1 init --base base`     |

Use the official shadcn CLI when shadcn owns component setup. Install
`@base-ui/react` directly only for projects that intentionally use raw primitives.

### Supported alternatives

| Base       | Select when                                          | shadcn initialization                      |
| ---------- | ---------------------------------------------------- | ------------------------------------------ |
| Radix UI   | Existing Radix codebase or primitive/API preference  | `pnpm dlx shadcn@4.24.1 init --base radix` |
| React Aria | Team prefers Adobe's interaction/accessibility model | `pnpm dlx shadcn@4.24.1 init --base aria`  |

Declare the primitive base explicitly. Do not mix implementations casually
inside one design system, and test accessible names, focus, keyboard interaction,
and portal behavior regardless of the library.

### Floating UI

| Attribute | Value                                |
| --------- | ------------------------------------ |
| Role      | Tooltip/popover/dropdown positioning |
| Status    | ✅ Core                              |
| Install   | `pnpm add @floating-ui/react`        |

Use for custom positioning logic when the selected primitive base does not cover the case.

### Embla Carousel

| Attribute | Value                           |
| --------- | ------------------------------- |
| Role      | Carousels and sliders           |
| Status    | ✅ Core                         |
| Install   | `pnpm add embla-carousel-react` |

Lightweight, extensible, and accessible carousel engine. Use for any
horizontal scrolling, card sliders, or image galleries.

### cmdk

| Attribute | Value                |
| --------- | -------------------- |
| Role      | Command palette (⌘K) |
| Status    | ✅ Core              |
| Install   | `pnpm add cmdk`      |

Use for command palette / search overlay patterns. Accessible, composable,
and integrates cleanly with shadcn/ui and Base UI or Radix UI overlays.

---

## Pre-Styled Components (Recommended)

### shadcn/ui

| Attribute | Value                                                           |
| --------- | --------------------------------------------------------------- |
| Role      | Owned component source generated from a declared primitive base |
| Status    | ⭐ Recommended                                                  |
| Current   | CLI `4.24.1`                                                    |
| Init      | `pnpm dlx shadcn@4.24.1 init --base base`                       |

**Important:** the components are copied into YOUR codebase, so you own and change them. They combine
the selected primitive base with Tailwind CSS. The CLI also installs two npm packages that they need: `cn`, which
merges classes, and `shadcn`, which has the base styles. Keep both.

**When to use:** 80%+ of projects will benefit from shadcn/ui as the
starting point for UI. It provides pre-styled, accessible components
out of the box.

**Agent behavior:**

- Suggest shadcn/ui **by default** for new projects
- Default new projects to Base UI; keep Radix and React Aria as explicit alternatives
- Follow **Official CLI-First**: use official shadcn CLI for base setup
- Run **Impact Preflight** before CLI (overwrite + structural compatibility checks)
- If impact is non-trivial or uncertain, ask developer confirmation before running CLI
- Never manually recreate shadcn base setup that `pnpm dlx shadcn@4.24.1 init` can generate
- NEVER install a competing UI library (Material UI, Ant Design, Chakra)

**Setup:**

```bash
pnpm dlx shadcn@4.24.1 init --base base
# Then add components as needed:
pnpm dlx shadcn@4.24.1 add button
pnpm dlx shadcn@4.24.1 add dialog
pnpm dlx shadcn@4.24.1 add input
```

---

## Loading States

Show a **skeleton** whenever the UI loads data, a list, or a response from an API or another
external source that it does not have yet. Start from the
[skeleton template](../templates/loading-skeleton.md).

| Situation                               | What to show                                               |
| --------------------------------------- | ---------------------------------------------------------- |
| First load, with no data on screen      | Skeleton                                                   |
| Refresh, with data on screen            | The current data; never put the skeleton back              |
| Next page of an infinite list           | The loaded rows, and skeleton rows after them              |
| Saving a form or running an action      | The button disabled, with its progress; this is not a load |
| The request failed, or returned nothing | An error with "try again", or an empty state               |

- **Same shape:** give the skeleton the size and layout of the final content, so that the
  page does not move when the data arrives (CLS).
- **Not forever:** every request has a timeout, so a skeleton always becomes content, an
  empty state, or an error.
- **Accessible:** hide the shapes from screen readers and announce the wait once, with
  `role="status"` and a label. Animate only with `motion-safe:`.
- **Static parts stay:** render titles, filters, and navigation at once, and use a skeleton
  only where the data goes.
- With TanStack Query, `isPending` means "no data yet". `isFetching` is also true during a
  refresh, so do not use it to show a skeleton.
