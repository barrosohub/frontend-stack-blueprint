---
title: "Icons"
version: "3.3.0"
updated: "2026-12-11"
tier: 1
---

# Icons

## Lucide (Default)

| Attribute | Value                               |
| --------- | ----------------------------------- |
| Role      | Icon library — clean, minimal style |
| Current   | `1.90.0`                            |
| Status    | ⭐ Default                          |
| Install   | `pnpm add lucide-react`             |
| Best for  | Professional apps, dashboards, SaaS |

### Usage

```typescript
import { Search, Settings, User, ChevronRight } from "lucide-react";

function Sidebar(): React.JSX.Element {
  return (
    <nav>
      <Search size={20} />
      <Settings size={20} />
      <User size={20} />
    </nav>
  );
}
```

**Agent behavior:** If the developer doesn't specify an icon library,
use Lucide. It's the default for all projects.

---

## Phosphor (Alternative)

| Attribute | Value                                      |
| --------- | ------------------------------------------ |
| Role      | Flexible icon library — 6 weight variants  |
| Current   | `2.1.10`                                   |
| Status    | ✅ Alternative                             |
| Install   | `pnpm add @phosphor-icons/react`           |
| Best for  | Design systems with weight variation needs |

### When to Use Instead of Lucide

- Project needs multiple icon weights (thin, light, regular, bold, fill, duotone)
- Design system requires weight consistency across icons
- Brand aesthetics favor Phosphor's style

---

## Tabler (Alternative)

| Attribute | Value                                         |
| --------- | --------------------------------------------- |
| Role      | Large icon catalog — 5400+ stroke-based icons |
| Current   | `3.57.0`                                      |
| Status    | ✅ Alternative                                |
| Install   | `pnpm add @tabler/icons-react`                |
| Best for  | Projects needing maximum icon variety         |

### When to Use Instead of Lucide

- Project needs an icon that Lucide doesn't have
- Breadth of catalog is more important than minimalism

---

## Iconoir (Alternative)

| Attribute   | Value                                                                                          |
| ----------- | ---------------------------------------------------------------------------------------------- |
| Role        | Geometric open-source SVG icons — 1,383 icons (1,671 SVGs incl. solid variants), 24×24 / 1.5px |
| Min Version | ≥7.11 (`7.12.2`, React `18 \|\| 19`, MIT)                                                      |
| Status      | ✅ Alternative                                                                                 |
| Install     | `pnpm add iconoir-react`                                                                       |
| Best for    | Geometric minimalist UI, outline/solid variant pairing, Figma/Framer design-to-code parity     |

### Usage

```tsx
import { IconoirProvider, Search, Settings } from "iconoir-react";

function HeaderActions(): React.JSX.Element {
  return (
    <IconoirProvider
      iconProps={{ strokeWidth: 1.5, width: "1.25em", height: "1.25em" }}
    >
      <Search />
      <Settings />
    </IconoirProvider>
  );
}
```

### When to Use Instead of Lucide

- Design system prefers Iconoir's 1.5px geometric aesthetic or outline + solid variant pairing
- Product teams share icons directly across Iconoir Figma/Framer files and React (`iconoir-react`)

---

## Decision Flow for Agents

```
Developer specifies icon library?
  → YES: Use what they specified
  → NO: Use Lucide (default)

Need multiple icon weights (thin → duotone)?
  → YES: Suggest Phosphor
  → NO: Stay with Lucide

Prefer geometric 1.5px icons with solid variants or Figma/Framer Iconoir parity?
  → YES: Suggest Iconoir (`iconoir-react`)

Lucide missing a specific icon?
  → Check Tabler or Iconoir catalog
  → Do NOT mix multiple icon libraries unless necessary
```

## Rules

- One icon library per project (prefer consistency)
- If mixing is unavoidable, document why in the project README
- Always use React components, not SVG strings
- Use component sizing props (`size` on Lucide/Phosphor/Tabler, or `width`/`height` / `IconoirProvider` on Iconoir) instead of ad hoc CSS sizing
