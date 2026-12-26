---
title: "Dates & Time"
version: "4.4.1"
updated: "2026-12-26"
tier: 1
---

# Dates & Time

## date-fns ≥4.1

| Attribute   | Value                                                     |
| ----------- | --------------------------------------------------------- |
| Role        | Date manipulation (lightweight, tree-shakable, immutable) |
| Min Version | ≥4.1 (`4.4.0`)                                            |
| Status      | ✅ Core                                                   |
| Install     | `pnpm add date-fns`                                       |

## @date-fns/tz

| Attribute | Value                               |
| --------- | ----------------------------------- |
| Role      | Native timezone handling via TZDate |
| Current   | `1.5.0`                             |
| Status    | ✅ Core (when timezone needed)      |
| Install   | `pnpm add @date-fns/tz`             |

## Why date-fns

- **Tree-shakable** — import only what you use
- **Immutable** — never mutates the original Date object
- **No prototype pollution** — unlike Moment.js
- **v4 brought native timezone** via `@date-fns/tz`
- **Smallest bundle** for typical usage vs Luxon and Day.js

## Rules

- In TypeScript, date-fns is the standard; Rust uses [jiff](rust.md) — no Moment.js, no Luxon, no Day.js
- Import functions individually: `import { format } from 'date-fns'`
- For timezones: use `TZDate` from `@date-fns/tz`
- For UTC-only: use `UTCDateMini` (239 bytes) from `@date-fns/utc`

## Patterns

```typescript
import { format, addDays, isAfter } from "date-fns";

// Basic formatting
const formatted = format(new Date(), "yyyy-MM-dd");

// Date arithmetic
const nextWeek = addDays(new Date(), 7);

// Comparison
const isPast = isAfter(new Date(), deadline);
```

### Timezone Handling

```typescript
import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";

// Create a timezone-aware date
const nyDate = new TZDate(2026, 2, 28, 12, 0, "America/New_York");
const formatted = format(nyDate, "yyyy-MM-dd HH:mm zzz");
```

## Future: Temporal API

The TC39 Temporal API has reached **Stage 4** and ships in Chrome, Edge, Firefox,
Node.js 26, and, since Safari 27.3 on 2026-12-14, in every major browser. That makes
it Baseline **Newly** Available. The blueprint supports Baseline **Widely** Available,
which comes 30 months later, so keep `date-fns` + `@date-fns/tz` as the cross-browser
default until then and until an evidence-based migration review completes. See
[backlog/under-evaluation.md](../backlog/under-evaluation.md).
