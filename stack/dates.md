---
title: "Dates & Time"
version: "3.0.0"
updated: "2026-12-06"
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

- date-fns is the standard — no Moment.js, no Luxon, no Day.js
- Import functions individually: `import { format } from 'date-fns'`
- For timezones: use `TZDate` from `@date-fns/tz`
- For UTC-only: use `UTCDateMini` (239 bytes)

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

The TC39 Temporal API has reached **Stage 4** and ships in Chrome, Firefox,
and Node.js 26, with Safari 27.3 Beta adding support while stable Safari /
Baseline availability remains pending (`2026-12-06`). Keep `date-fns` +
`@date-fns/tz` as the cross-browser default until Temporal reaches Baseline and
an evidence-based migration review completes. See
[backlog/under-evaluation.md](../backlog/under-evaluation.md).
